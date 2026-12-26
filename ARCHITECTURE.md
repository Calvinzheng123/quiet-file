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

The root HTML files and site.js remain as migration references. The release builds src/main.tsx, src/publication.tsx and src/app.tsx directly from source. One React root renders the publication and study routes with a recovery boundary. The homepage is prerendered in Node and hydrated. The homepage embeds the featured game for hydration. Other publication routes are prerendered with WebP thumbnails. Individual viewers fetch /stories/{slug}.json on demand. Study, Replay and Engine load as separate ES modules. The build never edits minified JavaScript. src/retrieve.ts handles side-to-move filtering and position ranking off the UI thread. release.mjs emits the sitemap, headers, credits and absolute metadata.

src/api.ts defines a provider adapter for the public archive. src/worker.ts offloads parsing and calls src/features.ts, shared with the offline generator. The IndexedDB local store contains one profile with name, synced ISO timestamp, source, options, latest ratings, archive cache, openings and games. Desktop and mobile use the same client. Existing qf: keys stay intact.

The anonymous homepage avoids downloading the opening book, archive indexes and engine on first load. The move parser and search index load on demand. The catalog contains both color perspectives per game. At this size a complete scan is practical. Position retrieval downloads the full FEN index only on first search and retains it in the worker for later queries. At larger scales shard by material and turn.
