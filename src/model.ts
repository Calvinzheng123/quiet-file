export interface CatalogGame {
  slug: string;
  title?: string;
  year: number;
  white: string;
  black: string;
  level?: string;
  sides: Array<ReturnType<typeof import("./features").features>>;
}
export interface Candidate {
  g: CatalogGame;
  score: number;
  reason: string;
  components: Record<string, number | null>;
}
const dimensions = [
  "pinned",
  "deficit",
  "length",
  "checks",
  "development",
  "center",
  "control",
  "shield",
  "isolated",
  "doubled",
  "pair",
  "balance",
  "queenEarly",
  "endgame",
  "queens",
  "open",
  "castle",
];
function catalogSimilarity(catalog) {
  const sides = catalog.flatMap((game) => game.sides);
  const scales = Object.fromEntries(
    dimensions.map((key) => {
      const values = sides.map((side) => side[key]).filter(Number.isFinite);
      if (!values.length) return [key, 1];
      const avg = values.reduce((sum, x) => sum + x, 0) / values.length;
      return [
        key,
        Math.sqrt(
          values.reduce((sum, x) => sum + (x - avg) ** 2, 0) / values.length,
        ) || 1,
      ];
    }),
  );
  return function similarity(v, g, keys = dimensions) {
    const scores = keys
      .filter((k) => v[k] != null && g[k] != null)
      .map((k) => Math.exp(-Math.abs(v[k] - g[k]) / scales[k]));
    return scores.length
      ? scores.reduce((x, y) => x + y) / scores.length
      : null;
  };
}
function relatedOpening(x, y) {
  const family = x.opening?.split(":")[0].trim();
  return (
    (family &&
      family !== "Unclassified" &&
      family === y.opening?.split(":")[0].trim()) ||
    (/^[A-E][0-9]{2}/.test(x.eco) && x.eco.slice(0, 3) === y.eco?.slice(0, 3))
  );
}
const mean = (a, k) => {
  const b = a.filter((x) => Number.isFinite(x[k]));
  return b.length ? b.reduce((s, x) => s + x[k], 0) / b.length : null;
};
const share = (a, b, k) => a.filter((x) => x[k] === b[k]).length / a.length;
function vector(a) {
  return Object.fromEntries(dimensions.map((k) => [k, mean(a, k)]));
}
export function masters(catalog) {
  const groups = new Map();
  for (let g of catalog.filter((g) => !g.title && !/Rapid/i.test(g.event)))
    for (let [i, name] of [g.white, g.black].entries()) {
      let list = groups.get(name) || [];
      list.push({
        ...g.sides[i],
        slug: g.slug,
        opponent: i ? g.white : g.black,
      });
      groups.set(name, list);
    }
  return [...groups].filter(
    ([, a]) =>
      a.length >= 20 &&
      new Set(a.map((x) => x.opponent)).size >= 2 &&
      ["w", "b"].every((c) => a.filter((x) => x.color === c).length >= 6),
  );
}
export function twins(a, catalog) {
  if (a.length < 10) return [];
  const similarity = catalogSimilarity(catalog);
  return masters(catalog)
    .map(([name, b]) => {
      let score = 0;
      for (let c of ["w", "b"]) {
        const own = a.filter((x) => x.color === c),
          other = b.filter((x) => x.color === c);
        if (!own.length) continue;
        let overlap = 0;
        for (let k of ["direction", "opening", "first"]) {
          for (let value of new Set(own.map((x) => x[k])))
            overlap +=
              Math.min(
                share(own, { [k]: value }, k),
                share(other, { [k]: value }, k),
              ) / 3;
        }
        score +=
          (own.length / a.length) *
          (0.75 * similarity(vector(own), vector(other)) + 0.25 * overlap);
      }
      const v = vector(a),
        w = vector(b);
      const facts = dimensions
        .filter(
          (k) => v[k] != null && w[k] != null && (v[k] !== 0 || w[k] !== 0),
        )
        .sort((x, y) => similarity(v, w, [y]) - similarity(v, w, [x]));
      return {
        name,
        score,
        b,
        facts: facts
          .filter((_, i) => i === 0 || i === facts.length - 1)
          .map((k) => [k, v[k], w[k]]),
        shared: b.find((x) =>
          a.some((y) => x.opening === y.opening && x.color === y.color),
        ),
      };
    })
    .sort((x, y) => y.score - x.score)
    .slice(0, 5);
}
export const weights = {
  opening: 0.25,
  tactics: 0.2,
  position: 0.2,
  style: 0.15,
  difficulty: 0.1,
  novelty: 0.1,
};
export const era = (g) =>
  g.year < 1886
    ? 0
    : g.year < 1945
      ? 1
      : g.year < 1972
        ? 2
        : g.year < 1997
          ? 3
          : 4;
const theme = (g) =>
  g.tags?.[0] ||
  (g.sides.some((f) => f.double)
    ? "Double check"
    : g.sides.some((f) => f.endgame)
      ? "Endgame"
      : "Middlegame");
export function redundancy(g, h) {
  return (
    (+[g.white, g.black].some((n) => n === h.white || n === h.black) +
      +(g.sides[0].opening === h.sides[0].opening) +
      +(theme(g) === theme(h))) /
    3
  );
}
export function rank(
  a,
  catalog,
  feedback = {},
  matches = [],
  k = 6,
  diverse = true,
  weightsIn = weights,
  level = "",
  poolOnly = false,
) {
  const similarity = catalogSimilarity(catalog);
  const liked = catalog.filter((g) =>
      ["More like this", "Save for later"].includes(feedback[g.slug]),
    ),
    less = catalog.filter((g) => feedback[g.slug] === "Less like this");
  const known = new Set(catalog.filter((g) => feedback[g.slug]).map(era));
  const profiles = ["w", "b"].map((c) => {
    let b = a.filter((x) => x.color === c);
    return { b, v: vector(b) };
  });
  let pool: Candidate[] = catalog
    .filter(
      (g) =>
        !["Already studied", "Not interested", "Less like this"].includes(
          feedback[g.slug],
        ),
    )
    .map((g) => {
      const affinity = (list) =>
        Math.max(0, ...list.map((h) => redundancy(g, h)));
      const likedAffinity = affinity(liked),
        adjustment = 0.18 * (likedAffinity - affinity(less));
      return g.sides
        .map((x, i) => {
          if (a.length && !profiles[i].b.length) return null;
          const master = matches.find(
            (m) => (i ? g.black : g.white) === m.name,
          );
          const { b, v } = profiles[i],
            n = b.filter((y) => y.opening === x.opening).length;
          const related = b.filter(
            (y) => y.opening !== x.opening && relatedOpening(x, y),
          ).length;
          const components = {
            opening: b.length ? (n + 0.5 * related) / b.length : null,
            tactics: b.length ? similarity(v, x, ["checks", "deficit"]) : null,
            position: similarity(v, x, [
              "center",
              "isolated",
              "doubled",
              "pair",
              "control",
              "shield",
            ]),
            style: master?.score ?? similarity(v, x),
            difficulty: g.level && level ? +(g.level === level) : null,
            novelty: +!known.has(era(g)),
          };
          let sum = 0,
            total = 0;
          for (const [key, w] of Object.entries(weightsIn))
            if (components[key] != null) {
              sum += components[key] * w;
              total += w;
            }
          const score = (total ? sum / total : 0) + adjustment;
          const reason =
            level && g.level === level
              ? "Your selected challenge level · " + level
              : n
                ? x.opening +
                  " in " +
                  n +
                  " of your " +
                  b.length +
                  " games as " +
                  (i ? "Black" : "White")
                : master
                  ? "Featuring " + master.name
                  : likedAffinity
                    ? "Shares a player, theme or opening with a saved or liked game"
                    : v.checks != null
                      ? "Checks by " +
                        (i ? "Black" : "White") +
                        " · " +
                        x.checks +
                        " here, " +
                        v.checks.toFixed(1) +
                        " in your games on average"
                      : g.title
                        ? "Guided challenge · " + g.level
                        : "Explore " + g.year + " · " + theme(g);
          return { g, score, reason, components };
        })
        .filter(Boolean)
        .sort((x, y) => y.score - x.score)[0];
    });
  return poolOnly ? pool : rerank(pool, k, diverse);
}
function rerank(pool: Candidate[], k: number, diverse: boolean) {
  let selected: Candidate[] = [];
  while (pool.length && selected.length < k) {
    let best = -Infinity,
      index = 0;
    pool.forEach((x, i) => {
      const penalty = diverse
        ? 0.36 * Math.max(0, ...selected.map((y) => redundancy(x.g, y.g)))
        : 0;
      if (x.score - penalty > best) {
        index = i;
        best = x.score - penalty;
      }
    });
    selected.push(...pool.splice(index, 1));
  }
  return selected;
}

// Keep rank() as a reproducible baseline. Hash ties independently of input order.
export const tuning = { repeat: 0.28, story: 0.16, explore: 0.08 };
export function recommend(
  a,
  catalog,
  feedback = {},
  matches = [],
  k = 5,
  level = "",
  seed = 0,
  recent: string[] = [],
  explore = false,
) {
  function hash(slug: string) {
    let h = seed | 0;
    for (const c of slug) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
    return (h ^ (h >>> 16)) >>> 0;
  }
  const ordered = catalog.slice().sort((x, y) => hash(x.slug) - hash(y.slug));
  // Score every candidate once and rerank only the short output.
  const pool = rank(
    a,
    ordered,
    feedback,
    matches,
    0,
    true,
    weights,
    level,
    true,
  );
  const seen = new Set(recent),
    openings = new Set(a.map((g) => g.opening));
  for (const item of pool) {
    const g = item.g;
    if (seen.has(g.slug)) item.score -= tuning.repeat;
    if (!a.length && g.title) item.score += tuning.story;
    if (
      explore &&
      a.length &&
      !openings.has(g.sides[0].opening) &&
      item.components.position > 0.65
    ) {
      item.score += tuning.explore;
      item.reason =
        "An opening outside your sample · " +
        g.sides[0].opening +
        ". " +
        item.reason;
    }
  }
  return rerank(pool, k, true);
}
