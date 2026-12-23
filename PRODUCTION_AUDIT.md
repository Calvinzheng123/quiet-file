# Release audit
Baseline main 4314547 was clean and matched origin/main. Reviewed tracked documentation, builds, sources, scores, browser images and tests. The history, local source folder and Quiet-File-site.zip contain no original React project or source maps. The zip is another static distribution.

npm ci reported zero vulnerabilities. npm run data found 330 legal scores, 11 eligible masters. npm run validate passed 12 tests, TypeScript and 1,036 HTML references. npm run evaluate ran the original single cold query. npm run dev rebuilt then reported port 8045 in use by the existing dist server. npm run browser passed all eight original widths there. npm run live failed to fetch all four browser requests. A client identifying Quiet File via User-Agent got HTTP 200 JSON with wildcard CORS for hikaru and erik. Browser success cannot be inferred.

## Findings before edits
- Previously open month caches become stale after rollover. Entries lack provenance and expiry. Latest-month requests can discard prior cached months. Missing or blocked responses have indistinct errors.
- Fragile bundle replacements, globals, DOM insertion after hydration, weakly typed components and hidden challenge initialization can leak solution context or shift layout.
- Two archives confuse navigation. Anonymous visitors see an unqualified account action. Mobile comparison and sharing need clearer next steps.
- Cold rank ties follow file order. Exact opening hits overwhelm position comparisons. Search blocks rendering. Cold evaluation has no engagement labels.
- Scores are legality checked, not independently authenticated. Championship bias limits master coverage. Compilation rights and corresponding engine source need verification before public redistribution.
- Public releases need host authentication, canonical origin, CI, cache and security configuration. Profile and PGN data must never enter the deploy tree. Existing screenshots include local timestamps.
