# Portfolio — Shaurya Pratap Rai

Personal portfolio website, deployed to GitHub Pages.

**Live site:** <https://kneelmortals.github.io/portfolio/>

A static site: hand-written HTML, CSS and JavaScript. No framework, no build
step, no analytics, no tracking.

## Layout

```text
index.html                         the whole page
assets/css/style.css               all styling
assets/js/main.js                  rail tracking, live commit feed, counters, reveal
assets/resume.html                 source of the one-page resume PDF
assets/shaurya-pratap-rai-resume.pdf
assets/data/chess-stats.json       FIDE + Chess.com figures, written by the updater
assets/data/github-stats.json      public repositories, written by the updater
assets/img/                        profile, app screenshot, favicon, OG image
scripts/update_chess_stats.py      fetches the chess figures and rewrites the data file
scripts/update_github_stats.py     fetches the public repositories and rewrites the data file
.github/workflows/                 the scheduled job that keeps those figures current
.nojekyll                          tells GitHub Pages to serve the files as they are
```

## Deploying

The site is served directly from the repository root by GitHub Pages.
Pushing to `main` publishes it — there is no build step.

```sh
git add -A
git commit -m "Update portfolio"
git push origin main
```

## The chess figures are live data

The FIDE and Chess.com numbers in the "Off hours" section are not typed in by
hand. `scripts/update_chess_stats.py` fetches them and writes
`assets/data/chess-stats.json`; `assets/js/main.js` reads that file at page
load and fills the numbers in, falling back to the values in the markup if the
fetch fails.

| Figure | Source |
| --- | --- |
| FIDE current + peak rating | the profile page and its rating-history chart |
| FIDE rated games | the same endpoint behind the profile's "Total Games" chart |
| Chess.com peak rating + games | the monthly game archives, per time class |
| First rating period | the earliest period in the rating history |

FIDE has no public API, so the profile page and the two endpoints its own
charts call are parsed directly. Chess.com's public API stopped returning the
`perfs` block, so the peak rating is recomputed from the archives: a rating
changes immediately after a game, so the highest pre-game rating is the
highest rating ever held.

### Reaching FIDE from a build server

`ratings.fide.com` refuses connections from datacentre addresses, which is
every GitHub runner, so the updater has more than one route:

1. **Direct** - the profile page and the json endpoint, when the address is
   not blocked.
2. **The W3C validator's source view** - the validator fetches the page
   itself and hands the source back, which is how the scheduled job gets the
   current ratings and the rating history when it runs on GitHub.
3. **The W3C text reader** - a last resort for the current ratings.

Anything that cannot be fetched keeps its last known value, so a blocked or
flaky source never blanks a number out of the page.

Run it by hand any time:

```sh
python3 scripts/update_chess_stats.py --render-pdf   # data file + resume html + pdf
git add -A && git commit -m "chore: refresh the chess figures" && git push
```

The scheduled workflow (`.github/workflows/update-chess-stats.yml`) runs it
every six hours, commits whatever changed, and lets GitHub Pages redeploy. It
can also be triggered by hand from the Actions tab.

Chess.com needs no help at all: the scheduled job reads the archives and
commits the new game count and peak ratings by itself. The FIDE numbers
come from the same job, except for the "rated games" total - that one is
only on an endpoint that refuses datacentre addresses, so it is refreshed
when the updater runs from a home connection.

## The GitHub figures are live data too

The "Latest repositories" strip and the public-repository count in the fact
bar are not typed in by hand either. `scripts/update_github_stats.py` reads
the public REST API and writes `assets/data/github-stats.json`;
`assets/js/main.js` renders that file at page load and falls back to the
markup when the fetch fails.

| Figure | Source |
| --- | --- |
| Repository list | `/users/KneelMortals/repos`, newest push first |
| Stars, language, last push | the same response |
| Public repository count, year joined | `/users/KneelMortals` |

The API needs no key; the workflow passes its own `GITHUB_TOKEN` so the
request is not counted against the 60-an-hour anonymous limit. Run it by
hand with:

```sh
python3 scripts/update_github_stats.py
```

The scheduled workflow runs both updaters every six hours, commits whatever
changed and lets GitHub Pages redeploy.

## Updating the resume

`assets/shaurya-pratap-rai-resume.pdf` is rendered from
`assets/resume.html`, which is a print-styled page. Render it with headless
Chrome:

```sh
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless --disable-gpu --no-pdf-header-footer \
  --print-to-pdf="$(pwd)/assets/shaurya-pratap-rai-resume.pdf" \
  "file://$(pwd)/assets/resume.html"
```

Keep it to a single page, and update the copy in `index.html` when the resume
changes so the two never disagree. The two FIDE ratings and the rated-game
count in the resume are patched by the updater, so they always match the site.

## Content source

Everything on the page comes from real, verifiable data:

- Chess ratings — <https://ratings.fide.com/profile/547039647>
- Chess.com — <https://www.chess.com/member/chess_sniffer>
- Projects, languages and the recent-commit feed — the GitHub API for
  `KneelMortals`
- StayServe figures — the repository itself

Update the project descriptions in the `#work` section whenever something
changes.
