#!/usr/bin/env python3
"""Refresh the GitHub figures on the portfolio site.

The public REST API needs no key:

  api.github.com/users/<user>/repos    every public repository
  api.github.com/users/<user>          the account itself (when it joined)

Unauthenticated requests are limited to 60 an hour per address, which is
plenty for one run every six hours. If a GITHUB_TOKEN is in the environment
it is used instead, which lifts the limit.

Output:
  assets/data/github-stats.json   the repositories the page renders

Usage:
  python3 scripts/update_github_stats.py
"""

import json
import os
import re
import subprocess
import sys
import time
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(ROOT, "assets", "data", "github-stats.json")

GITHUB_USER = "KneelMortals"

UA = "ShauryaPratapRaiPortfolio/1.0 (+https://kneelmortals.github.io/portfolio)"

# Two of the repositories have no description on GitHub, so the site keeps
# its own one-liner for them.
DESCRIPTION_FALLBACK = {
    "portfolio": (
        "Hand-written HTML, CSS and JavaScript — no framework, no build "
        "step, no analytics."
    ),
    "StayServe": (
        "A marketplace where students find rooms and room owners list them "
        "— live bookings, UPI payments and an admin console."
    ),
}


def fetch(url, tries=3):
    """GET a URL and return the body as text.

    curl is used rather than urllib: it is present on both macOS and the
    GitHub runner, and -4 keeps the runner off its blackholed IPv6 route.
    """
    cmd = [
        "curl", "-sS", "--http1.1", "--compressed", "-4",
        "--connect-timeout", "15", "--max-time", "60",
        "-A", UA,
        "-H", "Accept: application/vnd.github+json",
        "-H", "X-GitHub-Api-Version: 2022-11-28",
    ]
    token = os.environ.get("GITHUB_TOKEN")
    if token:
        cmd += ["-H", "Authorization: Bearer %s" % token]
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


def fetch_json(url):
    body = fetch(url)
    try:
        return json.loads(body.lstrip("\ufeff").strip())
    except ValueError as exc:
        snippet = re.sub(r"\s+", " ", body[:120]).strip()
        raise RuntimeError(
            "%s did not return json (%s) - first bytes: %s" % (url, exc, snippet)
        )


def load_previous():
    try:
        with open(DATA_PATH, encoding="utf-8") as handle:
            return json.load(handle)
    except (OSError, ValueError):
        return {}


def repositories():
    """Every public repository, newest push first."""
    rows = fetch_json(
        "https://api.github.com/users/%s/repos?per_page=100&sort=pushed"
        % GITHUB_USER
    )
    if not isinstance(rows, list):
        raise RuntimeError("the repository list was not a list")

    repos = []
    for row in rows:
        if row.get("fork") or row.get("archived"):
            continue
        name = row.get("name") or ""
        repos.append({
            "name": name,
            "description": (
                row.get("description")
                or DESCRIPTION_FALLBACK.get(name, "")
            ),
            "language": row.get("language") or "",
            "stars": row.get("stargazers_count") or 0,
            "forks": row.get("forks_count") or 0,
            "pushedAt": row.get("pushed_at") or "",
            "url": row.get("html_url")
            or "https://github.com/%s/%s" % (GITHUB_USER, name),
            "topics": row.get("topics") or [],
        })

    repos.sort(key=lambda repo: repo["pushedAt"], reverse=True)
    return repos


def account():
    """The account itself: when it joined and how many repos it has."""
    row = fetch_json("https://api.github.com/users/%s" % GITHUB_USER)
    created = row.get("created_at") or ""
    year = None
    match = re.match(r"(\d{4})-", created)
    if match:
        year = int(match.group(1))
    return {
        "publicRepos": row.get("public_repos"),
        "followers": row.get("followers") or 0,
        "joinedYear": year,
    }


def build_stats():
    repos = repositories()
    info = account()
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    return {
        "updated": now,
        "user": GITHUB_USER,
        "publicRepos": info["publicRepos"] or len(repos),
        "totalStars": sum(repo["stars"] for repo in repos),
        "joinedYear": info["joinedYear"],
        "repos": repos,
    }


def write_stats(stats):
    body = json.dumps(stats, indent=2, ensure_ascii=False) + "\n"
    previous = None
    if os.path.exists(DATA_PATH):
        with open(DATA_PATH, encoding="utf-8") as handle:
            previous = handle.read()
    if previous == body:
        print("  github stats are unchanged")
        return False
    with open(DATA_PATH, "w", encoding="utf-8") as handle:
        handle.write(body)
    print("  wrote %s" % os.path.relpath(DATA_PATH, ROOT))
    return True


def main():
    print("Fetching the public repositories of %s ..." % GITHUB_USER)
    try:
        stats = build_stats()
    except Exception as exc:
        print("  GitHub: FAILED (%s) - keeping the last known values" % exc)
        return 0

    write_stats(stats)

    names = ", ".join(repo["name"] for repo in stats["repos"][:3])
    print(
        "  %d public repositories, %d stars, latest: %s"
        % (stats["publicRepos"], stats["totalStars"], names)
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
