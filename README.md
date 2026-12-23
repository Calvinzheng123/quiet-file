# Quiet File

**Discover chess history through the games you play.** Replay a master game, find the combination, then compare a position from your own games with the historical archive.

[Desktop viewer](screens/1440-gamesviewer.png) · [Mobile challenge](screens/390-gameschallenge.png) · [Position comparison](screens/comparison.png) · [Player profile](screens/profile.png)

![Quiet File homepage with the Réti–Tartakower board](screens/home.png)

## Try it locally
No verified public URL yet. Use Node 22.14, npm and Python 3.

```sh
npm ci
npm run dev
```

1. Open [the Vienna challenge](http://127.0.0.1:8045/games/reti-tartakower-1910/?mode=challenge). Try a move or ask for a hint.
2. On [My Profile](http://127.0.0.1:8045/profile/), choose data/1985.pgn and enter **Karpov, Anatoly**. This demonstration uses an existing historical match, so it cannot measure personalization quality.
3. Compare your openings with the [master archive](http://127.0.0.1:8045/chess-dna/) or select a position and explore a historical continuation.

PGN processing, feedback and optional single-threaded Stockfish analysis stay in the browser. Chess.com username import is experimental. The identified API client retrieved real records but the local browser could not read the responses. [Privacy and deletion](PRIVACY.md).

## How it works
The site uses React, TypeScript, chess.js, esbuild, IndexedDB and Web Workers. The offline pipeline replayed **1,561 legal scores**, including 18 editorial stories. 36 players meet the comparison thresholds. Legal replay does not independently verify all historical details.

```mermaid
flowchart LR
  Records[Historical PGN] --> Build[Validate and extract features]
  Build --> Catalog[Static catalog]
  Build --> Index[Position snapshots]
  PGN[Local PGN or public archive] --> Worker[Parser worker]
  Worker --> Profile[Player profile]
  Profile --> Rank[Color-aware content ranker]
  Catalog --> Rank
  Feedback[Local feedback] --> Rank
  Rank --> Picks[Diverse study list]
  Profile --> Search[Position search worker]
  Index --> Search
```

- [Feature engineering](FEATURE_DICTIONARY.md) measures opening lines, development, pawn structure, tactical activity and recorded clocks.
- [Historical twins](MODEL_CARD.md) compare color-specific means and categorical overlap. The index describes tendencies, never playing strength.
- [Ranking](RECOMMENDATION_SYSTEM.md) combines content, explicit feedback, recency and diversity. Position retrieval prioritizes exact transpositions and explains approximate matches.
- [Evaluation](EVALUATION.md) holds out scores to construct 12 engineering profiles. The release ranker averaged 10.88 ms at K=5, with 12.37 ms p95 and zero within-list duplicates. No real preference or engagement lift has been established.

## Verify and deploy
Run npm run validate for a production build, link checks, TypeScript and 26 tests. npm run data regenerates datasets. npm run benchmark compares retrieval strategies. npm run evaluate accepts labeled snapshots. With the site running, npm run browser uses Google Chrome. npm run engines also uses Playwright Firefox and WebKit. npm run live tests browser access separately from npm run verify-api, which uses curl.

[Verification results](CHESS_VALIDATION.md) · [Architecture](ARCHITECTURE.md) · [Cloudflare Pages setup](DEPLOYMENT.md) · [Launch checklist](LAUNCH_CHECKLIST.md) · [Roadmap](FUTURE_WORK.md)

[Historical data sources](HISTORICAL_DATA_PIPELINE.md) include PGN Mentor and adapted Lichess broadcasts under [CC BY-SA 4.0](data/LICENSE.md). The opening taxonomy is CC0. Keep software notices and corresponding source links with any distribution.
