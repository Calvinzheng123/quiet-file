# Verification record
Original build started on localhost. No repository test manifest existed, so the baseline npm test returned ENOENT. All subsequent tests use the new build.

## Passed
- npm run data generated 330 distinct legal scores. The report records four duplicate sequences and one no-reply exclusion.
- npm run validate built the site, resolved 1,036 static local links and asset references, type-checked the source and passed 12 Node tests. The tests cover Réti's double check and both sides, pawn structure, mocked public API and incremental cache, pin and fork geometry, master eligibility, diversity and feedback, exact and structural position order, every generated FEN sequence, terminal boards and special moves, proxy restrictions, retries and cancellation, and one-color ranking.
- npm run browser exercised Google Chrome at 360, 375, 390, 430, 768, 1280, 1440 and 1920 CSS pixels with no detected document overflow or console errors. It imported the 1985 PGN, selected feedback, displayed twin results, found an exact position, ran depth-eight Stockfish, deleted data, exercised keyboard progress, played Qd8+ in challenge mode, and imported duplicate mocked API rows, checked persistence after reload and disconnected. See screens/ for 29 screenshots including error and progress states. The connected example uses Karpov's actual match games, not an independent user sample.
- npm run analyze -- reti-tartakower-1910 8 evaluated four candidate plies using the installed native engine. npm run evaluate produced the unlabeled benchmark documented in EVALUATION.md.

## External test
npm run live returned Failed to fetch for profile, stats, monthly list and January 2024 archive. All four command-line JSON checks also failed to decode. A profile header check showed HTTP 403. Browser mocks establish client behavior only.

Screenshots are visual review aids, not pixel regression tests. Engine download cancellation under poor connectivity, physical-device touch and drag, complete promotion UI, assistive technology, quota exhaustion and longitudinal memory behavior need further QA.
