# Verification record
Original build started on localhost. No repository test manifest existed, so the baseline npm test returned ENOENT. All subsequent tests use the new build.

## Passed
- npm run data generated 1,561 distinct legal scores. The report records four duplicate sequences and eight exclusions.
- npm run validate built the site, resolved 1,041 static local links and asset references, type-checked the source and passed 26 Node tests. The tests cover Réti's double check and both sides, pawn structure, mocked public API and incremental cache, pin and fork geometry, master eligibility, diversity and feedback, exact and structural position order, every generated FEN sequence, terminal boards and special moves, proxy restrictions, retries and cancellation, and one-color ranking.
- npm run browser exercised Google Chrome at 360, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels with no detected document overflow or console errors. It imported the 1985 PGN, selected feedback, displayed twin results, found an exact position, ran depth-eight Stockfish, deleted data, exercised keyboard progress, played Qd8+ in challenge mode, and imported duplicate mocked API rows, checked persistence after reload and disconnected. See screens/ for 35 screenshots including error and progress states. The connected example uses Karpov's actual match games, not an independent user sample.
- npm run analyze -- reti-tartakower-1910 8 evaluated four candidate plies using the installed native engine. npm run evaluate produced the unlabeled benchmark documented in EVALUATION.md.

## Release verification
A clean Git export exposed an untracked empty 404 directory dependency. The build now copies 404.html directly. The clean-copy installation, data generation, corrected build, link validation, type checking and 26 tests passed. Chromium and WebKit passed touch, UTM deep link, challenge, refresh, PGN, twin and position tests. Firefox could not launch on this Mac. Its graphics compositor failed and the second attempt timed out. There is no Firefox pass.

Lighthouse 12 mobile on localhost with uncompressed Python static serving measured Performance 81, Accessibility 100, Best Practices 100 and SEO 100. LCP 4.7 s and CLS 0. The performance target remains open. This is a local lab sample, not public telemetry.

## External API
See CHESSCOM_INTEGRATION.md. The identified client verified 50 public scores. Chrome could not access the four responses. No public Pages deployment has been verified. Screenshots cover the local production build only.
