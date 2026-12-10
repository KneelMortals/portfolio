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
assets/img/                        profile, app screenshot, favicon, OG image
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
changes so the two never disagree.

## Content source

Everything on the page comes from real, verifiable data:

- Chess ratings — <https://ratings.fide.com/profile/547039647>
- Projects, languages and the recent-commit feed — the GitHub API for
  `KneelMortals`
- StayServe figures — the repository itself

Update the ratings in `index.html` (search for `1598` and `1631`) and the
project descriptions in the `#work` section whenever something changes.