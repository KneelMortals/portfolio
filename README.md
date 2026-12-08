# Portfolio — Shaurya Pratap Rai

Personal portfolio website, deployed to GitHub Pages.

**Live site:** <https://kneelmortals.github.io/portfolio/>

## Layout

```text
index.html            the whole page
assets/css/style.css  all styling
assets/js/main.js     typewriter, counters, rings, board animation
assets/img/           favicon + images
```

## Deploying

The site is a static site served directly from the repository root by
GitHub Pages. Pushing to `main` publishes it — there is no build step.

```sh
git add -A
git commit -m "Update portfolio"
git push origin main
```

## Content source

Everything on the page comes from real, verifiable data:

- Chess ratings — <https://ratings.fide.com/profile/547039647>
- Projects, languages and activity — the GitHub API for `KneelMortals`

Update the ratings in `index.html` (search for `1598` and `1631`) and the
project descriptions in the `#work` section whenever something changes.
