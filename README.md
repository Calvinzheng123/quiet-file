# Quiet File
Discover chess history through the games you play.

## Run locally
Use Node 22.14 or compatible Node 22 with npm, Python 3 for local serving, Google Chrome for Playwright, and optionally a Stockfish executable on PATH.

```sh
npm ci
npm run validate
npm run dev
```

Open http://127.0.0.1:8045/ and serve **dist** only. The root HTML and site.js are the original static distribution. The new build wraps these assets without replacing them. No server is needed beyond file hosting. New pages require JavaScript.

Try Import PGN on /profile/ with data/1985.pgn and player name **Karpov, Anatoly**. These are real historical scores used to exercise the UI. The resulting similarity is a demonstration with overlapping historical data and cannot validate the model. Explore /for-you/, /chess-dna/, /positions/ and /library/. The older /games/ index still shows the 18 editorial stories. Disconnect afterwards.

## Commands
- npm run data regenerates both JSON indexes and validation.json.
- npm run analyze -- reti-tartakower-1910 8 analyzes one historical score offline.
- npm run build writes the static site. npm run check runs TypeScript. npm test runs Node tests.
- npm run browser exercises Chrome with localhost running, replaces test screenshots under screens/ and uses a fresh browser context.
- npm run live performs four real public requests from that origin. Browser tests otherwise use local data and mocked API traffic.
- npm run evaluate runs an unlabeled cold-start benchmark.

Read [architecture](ARCHITECTURE.md), [import contract](CHESSCOM_INTEGRATION.md), [privacy](PRIVACY.md), [historical pipeline](HISTORICAL_DATA_PIPELINE.md), [features](FEATURE_DICTIONARY.md), [model card](MODEL_CARD.md), [ranking](RECOMMENDATION_SYSTEM.md), [evaluation](EVALUATION.md), [verification](CHESS_VALIDATION.md), [deployment](DEPLOYMENT.md), [launch gates](LAUNCH_CHECKLIST.md) and [remaining work](FUTURE_WORK.md). Live import is unverified. PGN import works offline once site assets are available.
