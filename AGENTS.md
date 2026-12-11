# Project rules
- CHRONOS app code lives in src/chronos/ with its original plain-CSS stylesheet (src/chronos/chronos.css, linked in __root head) — preserves the source design.
- The showcase is one page (src/routes/index.tsx → src/chronos/App.tsx) with the original five hash sections (#optimization, #forecasts, #trials, #code, #partners); do not split into routes — user requires hash routes.
- src/chronos/data/verified_metrics.json and public/outcomes.json are byte-for-byte copies of the source and must never be edited; all results come from them.
- outcomes.json is fetched only on "Reveal ground truth" and its SHA-256 is checked against outcomesHash.
- No API calls, analytics, error reporting, accounts, databases or server functions — user requirement for a static site.
- Assets use relative paths (./mark.svg, ./outcomes.json) like the source.
