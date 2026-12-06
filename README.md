# tennent.net

The website of Professor Duncan Tennent, Consultant Shoulder & Elbow Surgeon.

Plain HTML, CSS and JavaScript with no build step. Netlify publishes this folder as it is.

- Each page is a folder with an `index.html` (for example `rotator-cuff-tear-repair/index.html` is served at `tennent.net/rotator-cuff-tear-repair/`).
- Shared styles: `assets/site.css`; score calculators: `assets/score.js` and `assets/score.css`.
- Images in `img/`, PDFs in `files/`.
- `_redirects` forwards old WordPress addresses.
- `.github/workflows/update-publications.yml` runs `scripts/update-publications.mjs` every Monday to add new papers from ORCID (0000-0001-5994-2279) to the Publications page.
