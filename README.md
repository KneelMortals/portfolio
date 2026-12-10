# Portfolio — Shaurya Pratap Rai

Personal portfolio website, deployed to GitHub Pages.

**Live site:** <https://kneelmortals.github.io/portfolio/>

A static site: hand-written HTML, CSS and JavaScript. No framework, no build
step, no analytics, no tracking. Every figure on the page is fetched by a
scheduled job and written into a json file that the page reads at load.

## Layout

```text
index.html                         the whole page
assets/css/style.css               all styling
assets/js/main.js                  rail tracking, live data, counters, reveal
assets/resume.html                 source of the one-page resume PDF
assets/shaurya-pratap-rai-resume.pdf
assets/data/chess-stats.json       FIDE + Chess.com figures
assets/data/github-stats.json      public repositories and recent commits
assets/img/                        profile, app screenshot, favicon, OG image
scripts/update_chess_stats.py      fetches the chess figures
scripts/update_github_stats.py     fetches the repositories and commits
.github/workflows/                 the scheduled job that keeps them current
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

## The live figures

Nothing on the page is typed in by hand. Two updaters fetch the data and
write two json files; `assets/js/main.js` reads those files at page load and
fills the numbers in, falling back to the values in the markup if a fetch
fails.

| Figure | Source | File |
| --- | --- | --- |
| FIDE rapid + blitz rating and peak | the profile page and its rating-history chart | `chess-stats.json` |
| First year on the FIDE list | the earliest period in the rating history | `chess-stats.json` |
| Chess.com peak rating and games | the monthly game archives, per time class | `chess-stats.json` |
| Public repositories, stars, languages | the GitHub REST API | `github-stats.json` |
| Recent commits | each repository's own commit list | `github-stats.json` |
| Public repository count, year joined | the GitHub REST API | `github-stats.json` |

The scheduled workflow (`.github/workflows/update-chess-stats.yml`, shown as
**"Update live data"** in the Actions tab) runs both updaters every six
hours, commits whatever changed and lets GitHub Pages redeploy. It can also
be triggered by hand from the Actions tab. Nothing has to be done by hand:
a source that cannot be reached keeps its last known value, so a flaky API
never blanks a number out of the page.

### Reaching FIDE from a build server

FIDE publishes no public API, so the profile page and the endpoint its own
chart calls are parsed directly. Chess.com's public API stopped returning the
`perfs` block, so the peak rating is recomputed from the archives: a rating
changes immediately after a game, so the highest pre-game rating is the
highest rating ever held.

`ratings.fide.com` refuses connections from datacentre addresses, which is
every GitHub runner, so the updater has more than one route:

1. **Direct** - the profile page and the json endpoint, when the address is
   not blocked.
2. **The W3C validator's source view** - the validator fetches the page
   itself and hands the source back, which is how the scheduled job gets the
   current ratings and the rating history when it runs on GitHub.
3. **The W3C text reader** - a last resort for the current ratings.

Run either updater by hand any time:

```sh
python3 scripts/update_chess_stats.py --render-pdf   # data file + resume html + pdf
python3 scripts/update_github_stats.py                # repositories + commits
```

## Updating the resume

`assets/shaurya-pratap-rai-resume.pdf` is rendered from
`assets/resume.html`, which is a print-styled page. The scheduled job
patches the two FIDE ratings in it and re-renders the PDF, so the resume and
the site never disagree. Render it by hand with headless Chrome:

```sh
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  --headless --disable-gpu --no-pdf-header-footer \
  --print-to-pdf="$(pwd)/assets/shaurya-pratap-rai-resume.pdf" \
  "file://$(pwd)/assets/resume.html"
```

Keep it to a single page, and update the copy in `index.html` when the resume
changes so the two never disagree.

## Content source

Everything on the page comes from real, verifiable data:

- Chess ratings — <https://ratings.fide.com/profile/547039647>
- Chess.com — <https://www.chess.com/member/chess_sniffer>
- Projects, languages, repositories and commits — the GitHub API for
  `KneelMortals`
- StayServe figures — the repository itself

Update the project descriptions in the `#work` section whenever something
changes.
