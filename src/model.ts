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
const dimensions = {
  pinned: 2,
  deficit: 5,
  length: 20,
  checks: 5,
  development: 2,
  center: 2,
  control: 3,
  shield: 2,
  isolated: 2,
  doubled: 2,
  pair: 1,
  balance: 4,
  queenEarly: 1,
  endgame: 1,
  queens: 40,
  open: 2,
  castle: 7,
};
const mean = (a, k) => {
  const b = a.filter((x) => Number.isFinite(x[k]));
  return b.length ? b.reduce((s, x) => s + x[k], 0) / b.length : null;
};
const share = (a, b, k) => a.filter((x) => x[k] === b[k]).length / a.length;
function vector(a) {
  return Object.fromEntries(
    Object.keys(dimensions).map((k) => [k, mean(a, k)]),
  );
}
function similarity(v, g, keys = Object.keys(dimensions)) {
  const scores = keys
    .filter((k) => v[k] != null && g[k] != null)
    .map((k) => Math.exp(-Math.abs(v[k] - g[k]) / dimensions[k]));
  return scores.length ? scores.reduce((x, y) => x + y) / scores.length : null;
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
      const facts = Object.keys(dimensions)
        .filter(
          (k) => v[k] != null && w[k] != null && (v[k] !== 0 || w[k] !== 0),
        )
        .sort((x, y) => similarity(v, w, [y]) - similarity(v, w, [x]));
      return {
        name,
        score,
        b,
        facts: [facts[0], facts.at(-1)].map((k) => [k, v[k], w[k]]),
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
      return g.sides
        .map((x, i) => {
          if (a.length && !profiles[i].b.length) return null;
          const master = matches.find(
            (m) => (i ? g.black : g.white) === m.name,
          );
          const { b, v } = profiles[i],
            n = b.filter((y) => y.opening === x.opening).length;
          const components = {
            opening: b.length ? n / b.length : null,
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
          const affinity = (list) =>
            Math.max(0, ...list.map((h) => redundancy(g, h)));
          const score =
            (total ? sum / total : 0) +
            0.18 * (affinity(liked) - affinity(less));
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
                  : affinity(liked)
                    ? "Shares a player, theme or opening with a saved or liked game"
                    : b.length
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
