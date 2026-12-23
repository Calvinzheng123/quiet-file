import fs from "node:fs";
import catalog from "./dist/catalog.json" with { type: "json" };
import { rank, redundancy, twins } from "./src/model.ts";
const k = 5,
  mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const records = process.argv[2]
  ? JSON.parse(fs.readFileSync(process.argv[2], "utf8"))
  : [{ games: [], events: [] }];
let seed = 91;
const sample = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const rows = [];
for (const { games, events, cutoff } of records) {
  if (events.length && !Number.isFinite(cutoff))
    throw Error("Need numeric cutoff");
  const train = events
    .filter((e) => e.time < cutoff)
    .sort((a, b) => a.time - b.time);
  const labels = new Set(
    events
      .filter(
        (e) =>
          e.time >= cutoff &&
          e.relevant === true &&
          catalog.some((g) => g.slug === e.game),
      )
      .map((e) => e.game),
  );
  const feedback = Object.fromEntries(
    train
      .filter((e) => e.event === "recommendation_feedback")
      .map((e) => [e.game, e.action]),
  );
  let views = train.filter((e) => e.event === "game_opened");
  let freq = (g) => views.filter((e) => e.game === g.slug).length;
  let strategies = {
    random: () =>
      catalog
        .map((g) => [sample(), g])
        .sort((x, y) => x[0] - y[0])
        .map((x) => x[1]),
    opening: () =>
      rank(games, catalog, {}, [], k, false, { opening: 1 }).map((x) => x.g),
    content: () =>
      rank(games, catalog, feedback, twins(games, catalog), k, false).map(
        (x) => x.g,
      ),
    diverse: () =>
      rank(games, catalog, feedback, twins(games, catalog), k, true).map(
        (x) => x.g,
      ),
  };
  if (views.length)
    strategies.popularity = () =>
      [...catalog].sort((a, b) => freq(b) - freq(a));
  for (const [model, fn] of Object.entries(strategies)) {
    let start = performance.now(),
      list = fn().slice(0, k),
      ms = performance.now() - start;
    let hits = list.map((g) => +labels.has(g.slug)),
      n = hits.filter(Boolean).length,
      dcg = (h) => h.reduce((s, x, i) => s + x / Math.log2(i + 2), 0);
    rows.push({
      model,
      cold: !games.length && !train.length,
      list: list.map((x) => x.slug),
      ms,
      diversity: mean(
        list.flatMap((g, i) =>
          list.slice(i + 1).map((h) => 1 - redundancy(g, h)),
        ),
      ),
      novelty: views.length
        ? mean(
            list.map(
              (g) =>
                -Math.log2((freq(g) + 1) / (views.length + catalog.length)),
            ),
          )
        : null,
      ...(labels.size
        ? {
            precision: n / k,
            recall: n / labels.size,
            mrr: n ? 1 / (hits.indexOf(1) + 1) : 0,
            ndcg: dcg(hits) / dcg(Array(Math.min(k, labels.size)).fill(1)),
          }
        : {}),
    });
  }
}
for (let model of new Set(rows.map((x) => x.model)))
  for (let cold of [true, false]) {
    let items = rows.filter((r) => r.model === model && r.cold === cold);
    if (!items.length) continue;
    let metrics = {
      model,
      cold,
      k,
      queries: items.length,
      coverage: new Set(items.flatMap((x) => x.list)).size / catalog.length,
    };
    for (let key of [
      "ms",
      "diversity",
      "novelty",
      "precision",
      "recall",
      "mrr",
      "ndcg",
    ]) {
      let vs = items.map((x) => x[key]).filter(Number.isFinite);
      if (vs.length) metrics[key] = mean(vs);
    }
    console.log(JSON.stringify(metrics));
  }

// Descriptive counts require real, attributed events. No estimate without exposure.
if (process.argv[2]) {
  const events = records.flatMap((r) =>
    r.events.filter((e) => e.time >= r.cutoff),
  );
  for (const arm of new Set(events.map((e) => e.arm))) {
    const count = (name) =>
      events.filter((e) => e.arm === arm && e.event === name).length;
    const shown = count("recommendation_shown"),
      started = count("challenge_started");
    if (shown || started)
      console.log({
        arm,
        ctr: shown ? count("recommendation_clicked") / shown : null,
        completion: started ? count("challenge_completed") / started : null,
      });
  }
  const rate = (arm) => {
    const subset = events.filter((e) => e.arm === arm);
    const shown = subset.filter(
      (e) => e.event === "recommendation_shown",
    ).length;
    return shown
      ? subset.filter((e) => e.event === "recommendation_clicked").length /
          shown
      : null;
  };
  if (rate("control") > 0 && rate("personalized") !== null)
    console.log({
      relativeCtrLift: rate("personalized") / rate("control") - 1,
    });
}
