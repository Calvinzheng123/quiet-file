# Quiet File implementation
Clean baseline 19ffeee. Static prerendered routes hydrate from a single minified React bundle with chess.js, embedded records and local bookmarks. No Markdown, source tree, package manifest, deployment workflow or tests. Original localhost returned 198760 bytes. npm test failed ENOENT. Risks include duplicated data, arrow-right undoing variations and stale selection during autoplay.
1. Preserve published files as build inputs. Add typed React islands, worker parsing, IndexedDB and profile. Patch viewer in build.
2. Validate PGN offline, generate static index, rank and diversify with local feedback.
3. Gate master comparisons on sample size and lazy-load position search.
4. Add optional engine, timeline and collections.
5. Evaluate offline, verify production routes with Chrome and document constraints.
Use npm, esbuild, chess.js and Playwright. No server dependency after build.
