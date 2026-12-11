# Project rules
- CHRONOS app code lives in src/chronos/ and keeps its original plain-CSS stylesheet (src/chronos/chronos.css, linked in __root head) — migrated as-is to preserve the source design.
- Each showcase section is its own route; link between them with pathOf() from src/chronos/model.ts — keeps links typed.
- src/chronos/data/verified_metrics.json and public/outcomes.json must stay in sync (outcomes hash is checked in Trials) — mismatches break outcome reveal.
