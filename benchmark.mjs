import fs from "node:fs";
import { recommend, rank, redundancy, twins } from "./src/model.ts";
import { nearest } from "./src/search.ts";
import catalog from "./dist/catalog.json" with { type: "json" };
const k = 5,
  avg = (a) => a.reduce((s, n) => s + n, 0) / a.length;
const p95 = (a) => [...a].sort((a, b) => a - b)[Math.ceil(0.95 * a.length) - 1];
const groups = Array.from({ length: 12 }, (_, i) =>
  catalog.filter((_, n) => n % 12 === i).slice(0, 24),
);
const pool = catalog.filter((g) => !groups.some((gs) => gs.includes(g)));
const samples = groups.map((gs, i) => gs.map((g, n) => g.sides[(i + n) % 2]));
const rows = [];
function run(model, games, seed) {
  if (model === "random") {
    let s = seed + 1;
    return pool
      .map((g) => [(s = (s * 16807) % 2147483647), g])
      .sort((a, b) => a[0] - b[0])
      .slice(0, k)
      .map((x) => x[1]);
  }
  if (model === "opening")
    return rank(games, pool, {}, [], k, false, { opening: 1 }).map((x) => x.g);
  const matches = twins(games, pool);
  return (
    model === "release"
      ? recommend(games, pool, {}, matches, k, "", seed)
      : rank(games, pool, {}, matches, k, model === "diverse")
  ).map((x) => x.g);
}
for (const model of ["random", "opening", "content", "diverse", "release"]) {
  for (const cold of [false, true]) {
    const lists = [],
      ms = [],
      div = [],
      stability = [];
    for (let i = 0; i < samples.length; i++) {
      const games = cold ? [] : samples[i];
      const start = performance.now(),
        list = run(model, games, i);
      ms.push(performance.now() - start);
      lists.push(list);
      div.push(
        avg(
          list.flatMap((x, j) =>
            list.slice(j + 1).map((y) => 1 - redundancy(x, y)),
          ),
        ),
      );
      const again = run(model, games, i);
      stability.push(
        list.filter((g, j) => again[j].slug === g.slug).length / k,
      );
    }
    rows.push({
      model,
      cold,
      coverage: new Set(lists.flat()).size / pool.length,
      diversity: avg(div),
      duplicate: avg(lists.map((list) => 1 - new Set(list).size / k)),
      stability: avg(stability),
      meanMs: avg(ms),
      p95Ms: p95(ms),
    });
  }
}
const before = process.memoryUsage().heapUsed;
const index = JSON.parse(fs.readFileSync("dist/positions.json", "utf8"));
const times = [];
for (const group of groups) {
  const g = group[0],
    fen = index[g.slug][Math.floor(g.moves.length / 2)];
  const start = performance.now();
  nearest(fen, index, g.slug);
  times.push(performance.now() - start);
}
console.log(
  JSON.stringify(
    {
      pool: pool.length,
      rows,
      positionMean: avg(times),
      positionP95: p95(times),
      heapDeltaMiB: (process.memoryUsage().heapUsed - before) / 1048576,
      maxRssMiB: process.resourceUsage().maxRSS / 1024,
    },
    null,
    2,
  ),
);
