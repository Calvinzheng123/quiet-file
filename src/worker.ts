import { features, parse, split } from "./features.ts";
onmessage = ({ data: { name, rows, pgn, limit } }) => {
  let games = new Map(),
    error = "",
    skipped = 0;
  const items = pgn ? split(pgn).map((pgn) => ({ pgn })) : rows;
  for (let [i, r] of items.entries()) {
    if (i % 5 === 0)
      postMessage({
        progress: "Analyzing your openings · " + (i + 1) + " / " + items.length,
      });
    try {
      let f = features(parse(r.pgn), name, r.time_class, r.url);
      games.set(f.id, f);
    } catch (e) {
      error = e.message;
      skipped++;
    }
  }
  postMessage({
    games: [...games.values()]
      .sort((a, b) => (pgn ? (b.date || "").localeCompare(a.date || "") : 0))
      .slice(0, limit),
    skipped,
    error,
  });
};
