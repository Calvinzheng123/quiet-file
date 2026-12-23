# Architecture

```mermaid
flowchart LR
  PGN[Historical PGN] --> Pipeline[Node + chess.js]
  Pipeline --> Scores[Static catalog and FEN index]
  API[Public API] --> Client[Typed serial client]
  Client --> Worker[PGN worker]
  File[Local PGN] --> Worker
  Worker --> IDB[(IndexedDB)]
  IDB --> Profile[React profile]
  Scores --> Model[Local ranking and search]
  Profile --> Model
  Feedback[Local feedback] --> Model
  Profile --> Engine[Optional Stockfish worker]
```

build.mjs copies the original prerendered routes, assets and licenses. The input has no unbundled React source. Guarded replacements in the build expose its existing React runtime, createRoot and SVG board, correct viewer state and emit challenge events. The extension mounts a second root in a dedicated element after the original component mounts. New routes have their own directory index and render the original header and footer. Unknown changes to bundle tokens cause the build to fail. Recovering the original source will simplify this bridge.

src/api.ts defines a provider adapter for the public archive. src/worker.ts offloads parsing and calls src/features.ts, shared with the offline generator. The IndexedDB local store contains one profile with name, synced ISO timestamp, source, options, latest ratings, archive cache, openings and games. Desktop and mobile use the same client. Existing qf: keys stay intact.

The anonymous homepage avoids downloading the opening book, archive indexes and engine on first load. The move parser and search index load on demand. The catalog contains both color perspectives per game. At this size a complete scan is practical. Position search runs on the main thread. Larger archives should shard by material and turn and use a worker. No server has access to file imports.
