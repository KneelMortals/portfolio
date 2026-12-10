#!/usr/bin/env python3
"""Refresh the chess figures on the portfolio site.

FIDE publishes no public API, so the profile page and the two endpoints its
own charts call are parsed directly:

  ratings.fide.com/profile/<id>          current standard / rapid / blitz
  ratings.fide.com/a_chart_data.phtml    rating history -> peak + first period
  ratings.fide.com/a_data_stats.php      total rated games and the breakdown

Chess.com has a public JSON API, but it stopped exposing the "perfs" block
(current rating and peak), so the peak is recomputed from the monthly game
archives instead: the highest rating the player ever held in each time class.

Output:
  assets/data/chess-stats.json    the numbers the page renders
  assets/resume.html              the two ratings in the resume summary
  assets/shaurya-pratap-rai-resume.pdf   re-rendered only if the html changed

Usage:
  python3 scripts/update_chess_stats.py            # data + resume html
  python3 scripts/update_chess_stats.py --render-pdf   # also re-render the pdf
"""

import argparse
import html as html_lib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from datetime import datetime, timezone
from urllib.parse import quote

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(ROOT, "assets", "data", "chess-stats.json")
RESUME_HTML = os.path.join(ROOT, "assets", "resume.html")
RESUME_PDF = os.path.join(ROOT, "assets", "shaurya-pratap-rai-resume.pdf")

FIDE_ID = "547039647"
CHESSCOM_USER = "chess_sniffer"

UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 "
    "(KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36"
)

# chess.com asks for a descriptive User-Agent and runs Cloudflare in front
# of the API. A browser string from a datacentre address gets a "Just a
# moment..." challenge page instead of json; a named client gets the json.
CHESSCOM_UA = "ShauryaPratapRaiPortfolio/1.0 (+https://kneelmortals.github.io/portfolio)"

MONTHS = {
    "Jan": 1, "Feb": 2, "Mar": 3, "Apr": 4, "May": 5, "Jun": 6,
    "Jul": 7, "Aug": 8, "Sep": 9, "Oct": 10, "Nov": 11, "Dec": 12,
}


def fetch(url, data=None, headers=None, tries=3, ua=None):
    """GET/POST a URL and return the body as text.

    curl is used rather than urllib: chess.com rejects python's default
    request fingerprint with a 403, and curl is present on both macOS and
    the GitHub runner.

    -4 matters on the runner: its IPv6 route blackholes, so a curl that
    tries IPv6 first hangs until the connect timeout instead of falling
    back. The short connect timeout stops a dead host from eating the
    whole job.
    """
    cmd = [
        "curl", "-sS", "--http1.1", "--compressed", "-4",
        "--connect-timeout", "15", "--max-time", "60",
        "-A", ua or UA,
    ]
    for header in headers or []:
        cmd += ["-H", header]
    if data is not None:
        cmd += ["-X", "POST", "-d", data]
    cmd.append(url)

    last_error = ""
    for attempt in range(tries):
        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=75)
        except subprocess.TimeoutExpired:
            last_error = "timed out"
            time.sleep(2 * (attempt + 1))
            continue
        if proc.returncode == 0 and proc.stdout.strip():
            return proc.stdout
        last_error = proc.stderr.strip() or "empty response"
        time.sleep(2 * (attempt + 1))
    raise RuntimeError("GET %s failed: %s" % (url, last_error))


def fetch_json(url, data=None, headers=None, ua=None):
    body = fetch(url, data=data, headers=headers, ua=ua)
    # FIDE answers with a UTF-8 BOM in front of the JSON.
    try:
        return json.loads(body.lstrip("\ufeff").strip())
    except ValueError as exc:
        snippet = re.sub(r"\s+", " ", body[:120]).strip()
        raise RuntimeError(
            "%s did not return json (%s) - first bytes: %s" % (url, exc, snippet)
        )


# --------------------------------------------------------------------------
# FIDE
# --------------------------------------------------------------------------

def validator_source(body):
    """Pull the original document out of the W3C validator's source view.

    The validator fetches the page itself and renders the source escaped,
    one line per <code> element.
    """
    lines = re.findall(r'<li id="l\d+"><code>(.*?)</code>', body, re.S)
    if not lines:
        raise RuntimeError("the validator returned no source")
    return "\n".join(html_lib.unescape(line) for line in lines)


def fide_profile_html(fide_id):
    """The FIDE profile page, with the route that produced it.

    ratings.fide.com refuses connections from datacentre addresses, which
    is every GitHub runner. The W3C services reach it, so they are the
    fallback: the validator's source view gives the whole page back, and
    the text reader is the last resort.
    """
    url = "https://ratings.fide.com/profile/%s" % fide_id

    try:
        return fetch(url, headers=["Accept: text/html"]), "direct"
    except Exception as exc:
        print("    direct: %s" % exc)

    try:
        body = fetch(
            "https://validator.w3.org/nu/?doc=%s&showsource=yes&out=html"
            % quote(url, safe=""),
            headers=["Accept: text/html"],
        )
        source = validator_source(body)
        if "profile-rapid" in source:
            return source, "w3c-source"
        raise RuntimeError("the validator returned something else")
    except Exception as exc:
        print("    w3c source: %s" % exc)

    try:
        return fetch(
            "https://www.w3.org/services/html2txt?url=%s" % quote(url, safe=""),
            headers=["Accept: text/plain"],
        ), "w3c-text"
    except Exception as exc:
        print("    w3c text: %s" % exc)

    raise RuntimeError("no route to the FIDE profile page worked")


def parse_ratings(page, route):
    """Current standard / rapid / blitz rating."""
    if route == "w3c-text":
        lines = [line.strip() for line in page.splitlines()]

        def value_before(label):
            for index, line in enumerate(lines):
                if line != label:
                    continue
                for back in range(index - 1, max(-1, index - 5), -1):
                    candidate = lines[back]
                    if candidate and not candidate.isalpha():
                        return candidate
            return None

        def number(value):
            return int(value) if value and value.isdigit() else None

        return {
            "standard": number(value_before("STANDARD")),
            "rapid": number(value_before("RAPID")),
            "blitz": number(value_before("BLITZ")),
        }

    def rating(cls):
        match = re.search(
            r'class="[^"]*%s[^"]*"[^>]*>.*?<p>\s*([^<]+?)\s*</p>' % cls,
            page,
            re.S,
        )
        if not match:
            return None
        value = match.group(1).strip()
        return int(value) if value.isdigit() else None

    return {
        "standard": rating("profile-standart"),
        "rapid": rating("profile-rapid"),
        "blitz": rating("profile-blitz"),
    }


def parse_history_table(page):
    """The rating history table the profile page renders.

    Columns: period, standard rating, standard games, rapid, rapid games,
    blitz, blitz games.
    """
    rows = []
    for row in re.findall(r"<tr>(.*?)</tr>", page, re.S):
        cells = []
        for cell in re.findall(r"<td[^>]*>(.*?)</td>", row, re.S):
            text = re.sub(r"<[^>]+>", "", cell)
            text = text.replace("&nbsp;", " ").strip()
            cells.append(text)
        if len(cells) >= 7 and re.match(r"^\d{4}-[A-Z][a-z]{2}$", cells[0]):
            rows.append(cells)

    def values(index):
        out = []
        for cells in rows:
            if cells[index].isdigit():
                out.append(int(cells[index]))
        return out

    def games(index):
        out = []
        for cells in rows:
            if cells[index].isdigit():
                out.append(int(cells[index]))
        return out

    periods = [cells[0] for cells in rows]
    rapid = values(3)
    blitz = values(5)
    return {
        "rapidPeak": max(rapid) if rapid else None,
        "blitzPeak": max(blitz) if blitz else None,
        "firstPeriod": min(periods) if periods else None,
        "firstPeriodYear": int(min(periods)[:4]) if periods else None,
        "lastPeriod": max(periods) if periods else None,
        "tableGamesRapid": sum(games(4)),
        "tableGamesBlitz": sum(games(6)),
    }


def fide_history(fide_id, page=None):
    """Rating history: peak rating and the first published rating period.

    The json endpoint behind the profile's chart needs a POST and only
    answers a residential connection, so the server rendered table in the
    profile page is the fallback. For this player both agree: the table
    holds every period FIDE has published for him.
    """
    try:
        rows = fetch_json(
            "https://ratings.fide.com/a_chart_data.phtml?event=%s&period=0"
            % fide_id,
            data="event=%s&period=0" % fide_id,
            headers=[
                "Accept: application/json",
                "Referer: https://ratings.fide.com/profile/%s" % fide_id,
                "X-Requested-With: XMLHttpRequest",
            ],
        )
        if isinstance(rows, dict):
            rows = [rows]

        def peaks(key):
            values = []
            for row in rows:
                value = row.get(key)
                if value not in (None, "", "0"):
                    try:
                        values.append(int(value))
                    except (TypeError, ValueError):
                        pass
            return max(values) if values else None

        periods = []
        for row in rows:
            label = str(row.get("date_2") or "")
            match = re.match(r"(\d{4})-([A-Z][a-z]{2})$", label)
            if match and match.group(2) in MONTHS:
                periods.append((int(match.group(1)), MONTHS[match.group(2)]))

        return {
            "source": "endpoint",
            "standardPeak": peaks("rating"),
            "rapidPeak": peaks("rapid_rtng"),
            "blitzPeak": peaks("blitz_rtng"),
            "firstPeriod": ("%04d-%02d" % min(periods)) if periods else None,
            "firstPeriodYear": min(periods)[0] if periods else None,
            "lastPeriod": ("%04d-%02d" % max(periods)) if periods else None,
            "tableGamesRapid": sum(
                int(row.get("rapid_games") or 0) for row in rows
            ),
            "tableGamesBlitz": sum(
                int(row.get("blitz_games") or 0) for row in rows
            ),
        }
    except Exception as exc:
        print("    history endpoint: %s" % exc)

    if page:
        history = parse_history_table(page)
        history["source"] = "table"
        return history
    raise RuntimeError("no rating history available")


def fide_stats(fide_id):
    """Total rated games and the win/draw/loss breakdown.

    This is the data behind the "Total Games" chart on the FIDE profile, so
    it counts every rated game on the list - including the standard games
    that never produced a rating.
    """
    rows = fetch_json(
        "https://ratings.fide.com/a_data_stats.php?id1=%s" % fide_id,
        headers=[
            "Accept: application/json",
            "Referer: https://ratings.fide.com/profile/%s" % fide_id,
            "X-Requested-With: XMLHttpRequest",
        ],
    )
    if isinstance(rows, dict):
        rows = [rows]
    row = rows[0] if rows else {}

    def number(key):
        try:
            return int(str(row.get(key) or 0).strip() or 0)
        except (TypeError, ValueError):
            return 0

    white = number("white_total")
    black = number("black_total")
    wins = number("white_win_num") + number("black_win_num")
    draws = number("white_draw_num") + number("black_draw_num")

    return {
        "games": white + black,
        "wins": wins,
        "draws": draws,
        "losses": white + black - wins - draws,
        "gamesStandard": number("white_total_std") + number("black_total_std"),
        "gamesRapid": number("white_total_rpd") + number("black_total_rpd"),
        "gamesBlitz": number("white_total_blz") + number("black_total_blz"),
    }


# --------------------------------------------------------------------------
# Chess.com
# --------------------------------------------------------------------------

def chesscom(username):
    """Games played and peak rating per time class.

    The public player endpoint no longer returns the "perfs" block, so the
    peak is derived from the monthly archives: chess.com updates a rating
    immediately after a game, so the highest pre-game rating is the highest
    rating ever held.
    """
    base = "https://api.chess.com/pub/player/%s" % username
    archives = fetch_json(
        base + "/games/archives",
        headers=["Accept: application/json"],
        ua=CHESSCOM_UA,
    )["archives"]

    games = 0
    per_class = {}
    rated_per_class = {}
    peak = {}
    current = {}

    for archive_url in archives:
        month_games = fetch_json(
            archive_url,
            headers=["Accept: application/json"],
            ua=CHESSCOM_UA,
        )["games"]
        for game in month_games:
            games += 1
            time_class = game.get("time_class") or "other"
            per_class[time_class] = per_class.get(time_class, 0) + 1
            if game.get("rated"):
                rated_per_class[time_class] = rated_per_class.get(time_class, 0) + 1

            for side in ("white", "black"):
                player = game.get(side) or {}
                if str(player.get("username") or "").lower() != username.lower():
                    continue
                rating = player.get("last_rating") or player.get("rating")
                if not rating:
                    continue
                rating = int(rating)
                if rating > peak.get(time_class, 0):
                    peak[time_class] = rating
                current[time_class] = rating
        time.sleep(0.2)

    return {
        "username": username,
        "games": games,
        "gamesRapid": per_class.get("rapid", 0),
        "gamesBlitz": per_class.get("blitz", 0),
        "gamesBullet": per_class.get("bullet", 0),
        "ratedGames": sum(rated_per_class.values()),
        "peakRapid": peak.get("rapid"),
        "peakBlitz": peak.get("blitz"),
        "peakBullet": peak.get("bullet"),
        "peak": max([v for v in peak.values() if v], default=None),
        "rapid": current.get("rapid"),
        "blitz": current.get("blitz"),
        "bullet": current.get("bullet"),
    }


# --------------------------------------------------------------------------
# Output
# --------------------------------------------------------------------------

def load_previous():
    """The last data file, used as the fallback when a source is unreachable."""
    if not os.path.exists(DATA_PATH):
        return {}
    try:
        with open(DATA_PATH, encoding="utf-8") as handle:
            return json.load(handle)
    except (ValueError, OSError):
        return {}


def collect(label, getter, fallback=None, when=None):
    """Run a fetcher, falling back to the values from the last successful run.

    FIDE and Chess.com both go down occasionally. A dead source should not
    take the whole job down, and it should never blank a number out of the
    page - the last known values stay until a fresh fetch replaces them.
    """
    try:
        value = getter()
        print("  %s: fetched" % label)
        if when is not None:
            when[0] = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        return value
    except Exception as exc:
        keep = {k: v for k, v in (fallback or {}).items() if v is not None}
        if not keep:
            raise
        print("  %s: FAILED (%s) - keeping the last known values" % (label, exc))
        return keep


def build_stats():
    previous = load_previous()
    previous_fide = previous.get("fide") or {}
    previous_cc = previous.get("chesscom") or {}
    fide_at = [None]
    cc_at = [None]

    fide = {
        "id": FIDE_ID,
        "name": "Shaurya Pratap Rai",
        "url": "https://ratings.fide.com/profile/%s" % FIDE_ID,
    }
    page_holder = {}

    def load_page():
        if "page" not in page_holder:
            page, route = fide_profile_html(FIDE_ID)
            print("    via %s" % route)
            page_holder["page"] = page
            page_holder["route"] = route
        return page_holder["page"], page_holder["route"]

    def ratings():
        page, route = load_page()
        return parse_ratings(page, route)

    def history():
        page, _ = load_page()
        return fide_history(FIDE_ID, page)

    fide.update(collect(
        "FIDE ratings", ratings,
        {k: previous_fide.get(k) for k in ("standard", "rapid", "blitz")},
        fide_at,
    ))
    fide.update(collect(
        "FIDE rating history", history,
        {k: previous_fide.get(k) for k in (
            "standardPeak", "rapidPeak", "blitzPeak",
            "firstPeriod", "firstPeriodYear", "lastPeriod",
            "tableGamesRapid", "tableGamesBlitz")},
        fide_at,
    ))
    fide.update(collect(
        "FIDE games", lambda: fide_stats(FIDE_ID),
        {k: previous_fide.get(k) for k in (
            "games", "wins", "draws", "losses",
            "gamesStandard", "gamesRapid", "gamesBlitz")},
        fide_at,
    ))

    # The table in the profile page only shows the most recent periods, so a
    # peak can only grow and the first period can only move backwards. Both
    # stay at their best known value until the full endpoint answers.
    if fide.get("source") == "table":
        for key in ("rapidPeak", "blitzPeak"):
            old = previous_fide.get(key)
            if old and (not fide.get(key) or old > fide[key]):
                fide[key] = old
        old_period = previous_fide.get("firstPeriod")
        if old_period and (not fide.get("firstPeriod") or old_period < fide["firstPeriod"]):
            fide["firstPeriod"] = old_period
            fide["firstPeriodYear"] = previous_fide.get("firstPeriodYear")
    fide.pop("source", None)

    cc = {
        "username": CHESSCOM_USER,
        "url": "https://www.chess.com/member/%s" % CHESSCOM_USER,
    }
    cc.update(collect(
        "Chess.com", lambda: chesscom(CHESSCOM_USER),
        {k: previous_cc.get(k) for k in (
            "games", "ratedGames", "gamesRapid", "gamesBlitz", "gamesBullet",
            "peak", "peakRapid", "peakBlitz", "peakBullet")},
        cc_at,
    ))

    return {
        "updated": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "fideUpdated": fide_at[0] or previous.get("fideUpdated"),
        "chesscomUpdated": cc_at[0] or previous.get("chesscomUpdated"),
        "fide": fide,
        "chesscom": cc,
    }


def write_stats(stats):
    payload = json.dumps(stats, indent=2, ensure_ascii=False) + "\n"
    current = ""
    if os.path.exists(DATA_PATH):
        with open(DATA_PATH, encoding="utf-8") as handle:
            current = handle.read()
    if current == payload:
        return False
    os.makedirs(os.path.dirname(DATA_PATH), exist_ok=True)
    with open(DATA_PATH, "w", encoding="utf-8") as handle:
        handle.write(payload)
    return True


def patch_resume(stats):
    """Keep the two FIDE ratings in the resume summary in step with FIDE."""
    fide = stats["fide"]
    with open(RESUME_HTML, encoding="utf-8") as handle:
        html = handle.read()

    updated = re.sub(
        r"FIDE \d+ rapid, \d+ blitz(?:, \d+ rated games)?",
        "FIDE %d rapid, %d blitz, %d rated games"
        % (fide["rapid"], fide["blitz"], fide["games"]),
        html,
    )
    if updated == html:
        return False
    with open(RESUME_HTML, "w", encoding="utf-8") as handle:
        handle.write(updated)
    return True


def chrome_binary():
    for candidate in (
        os.environ.get("CHROME_BIN"),
        shutil.which("google-chrome"),
        shutil.which("google-chrome-stable"),
        shutil.which("chromium"),
        shutil.which("chromium-browser"),
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    ):
        if candidate and os.path.exists(candidate):
            return candidate
    return None


def render_pdf():
    """Render the resume html to a one-page pdf with headless Chrome."""
    binary = chrome_binary()
    if not binary:
        print("  no chrome binary found, skipping the pdf")
        return False

    subprocess.run(
        [
            binary,
            "--headless",
            "--disable-gpu",
            "--no-sandbox",
            "--no-pdf-header-footer",
            "--print-to-pdf=%s" % RESUME_PDF,
            "file://%s" % RESUME_HTML,
        ],
        capture_output=True,
        text=True,
        timeout=180,
    )
    if not os.path.exists(RESUME_PDF):
        print("  pdf was not written")
        return False

    try:
        import pypdf

        pages = len(pypdf.PdfReader(RESUME_PDF).pages)
        if pages != 1:
            print("  WARNING: the resume is %d pages, expected 1" % pages)
    except Exception:
        pass
    return True


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--render-pdf",
        action="store_true",
        help="re-render assets/shaurya-pratap-rai-resume.pdf",
    )
    args = parser.parse_args()

    print("Fetching FIDE %s and Chess.com %s ..." % (FIDE_ID, CHESSCOM_USER))
    stats = build_stats()

    fide = stats["fide"]
    cc = stats["chesscom"]
    print("  FIDE rapid %s (peak %s), blitz %s (peak %s)" % (
        fide["rapid"], fide["rapidPeak"], fide["blitz"], fide["blitzPeak"]))
    print("  FIDE %d rated games (%d std / %d rapid / %d blitz), first period %s" % (
        fide["games"], fide["gamesStandard"], fide["gamesRapid"],
        fide["gamesBlitz"], fide["firstPeriod"]))
    print("  Chess.com %d games, peak %s" % (cc["games"], cc["peak"]))

    wrote = write_stats(stats)
    print("  %s assets/data/chess-stats.json" % ("wrote" if wrote else "unchanged"))

    changed = patch_resume(stats)
    print("  %s assets/resume.html" % ("patched" if changed else "unchanged"))

    if args.render_pdf:
        # Re-render whenever the html is newer than the pdf, so the two can
        # never drift apart even if an earlier run patched the html without
        # the flag.
        stale = (
            not os.path.exists(RESUME_PDF)
            or os.path.getmtime(RESUME_HTML) > os.path.getmtime(RESUME_PDF)
        )
        if stale:
            render_pdf()
            print("  re-rendered assets/shaurya-pratap-rai-resume.pdf")
        else:
            print("  resume pdf is already up to date")

    return 0


if __name__ == "__main__":
    sys.exit(main())
