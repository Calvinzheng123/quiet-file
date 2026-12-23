export type PublicProfile = { username: string };
export type Ratings = Record<string, { last?: { rating: number } }>;
export type Archives = { archives: string[] };
export type Month = { games: Row[] };
export type Row = {
  url: string;
  pgn: string;
  rules: string;
  time_class: string;
  rated: boolean;
  end_time: number;
};
export type MonthEntry = { fetchedAt: number; closed: boolean; games: Row[] };
export type ArchiveCache = Record<string, MonthEntry>;
export type Options = {
  fullRefresh?: boolean;
  name: string;
  limit: number;
  speed: string;
  rated: boolean;
};
export type Provider = (
  o: Options,
  s: AbortSignal,
  progress: (m: string) => void,
  cache?: ArchiveCache,
) => Promise<{
  rows: Row[];
  ratings: Record<string, number>;
  cache: ArchiveCache;
}>;
export const speeds = ["rapid", "blitz", "bullet", "daily"];
function check(ok: unknown) {
  if (!ok) throw Error("Unexpected Chess.com response. Try importing PGN.");
}
export const chessCom: Provider = async (
  { name, limit, speed, rated, fullRefresh },
  signal,
  progress,
  old = {},
) => {
  name = name.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9_-]{1,48}[a-z0-9]$/.test(name))
    throw Error(
      "Check the username. Use letters, digits, underscores or hyphens.",
    );
  const base = "https://api.chess.com/pub/player/" + name;
  async function get(path: string) {
    for (let i = 0; ; i++) {
      signal.throwIfAborted();
      let res: Response | undefined;
      try {
        res = await fetch(
          (typeof USE_PROXY !== "undefined" && USE_PROXY
            ? "/public-chess/" + name
            : base) + path,
          {
            signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
            credentials: "omit",
            referrerPolicy: "no-referrer",
          },
        );
      } catch {
        signal.throwIfAborted();
      }
      if (res?.ok)
        return res.json().catch(() => {
          throw Error("Invalid JSON from Chess.com");
        });
      if (res?.status === 403)
        throw Error("Chess.com declined this request. Use Import PGN instead.");
      if (res?.status === 404)
        throw Error(path ? "Archive unavailable" : "Profile not found");
      const rate = res?.status === 429;
      const retry = res?.headers.get("Retry-After");
      const delay = Math.max(
        1000 * 2 ** i,
        Number(retry) * 1000 || Date.parse(retry || "") - Date.now() || 0,
      );
      if (i >= 2 || delay > 30000 || (res && !rate && res.status < 500))
        throw Error(
          rate
            ? "Rate limited. Try again later."
            : "Cannot reach Chess.com. Check your connection or import PGN.",
        );
      progress(
        rate
          ? "Rate limited · waiting to retry"
          : "Connection interrupted · retrying",
      );
      await new Promise<void>((resolve, reject) => {
        let id = setTimeout(resolve, delay);
        signal.addEventListener(
          "abort",
          () => {
            clearTimeout(id);
            reject(signal.reason);
          },
          { once: true },
        );
      });
    }
  }
  const profile: PublicProfile = await get("");
  check(
    typeof profile?.username === "string" &&
      profile.username.toLowerCase() === name,
  );
  const stats: Ratings = await get("/stats"),
    ratings: Record<string, number> = {};
  check(stats && typeof stats === "object" && !Array.isArray(stats));
  for (let k of speeds) {
    let v = stats["chess_" + k]?.last?.rating;
    if (v !== undefined) {
      check(Number.isFinite(v));
      ratings[k] = v;
    }
  }
  progress("Retrieving recent games");
  const list = ((await get("/games/archives")) as Archives)?.archives;
  check(
    Array.isArray(list) &&
      list.every(
        (x: string) =>
          typeof x === "string" &&
          x.toLowerCase().startsWith(base + "/games/") &&
          /^\d{4}\/(0[1-9]|1[012])$/.test(x.slice(base.length + 7)),
      ),
  );
  const rows = new Map<string, Row>();
  const cache: ArchiveCache = {};
  const now = Date.now(),
    prefix = "chess.com:" + name + ":";
  const newestFirst = [...new Set<string>(list.map((x) => x.slice(-7)))]
    .sort()
    .reverse();
  for (const month of newestFirst) {
    const key = prefix + month,
      entry = old?.[key];
    const [year, m] = month.split("/").map(Number);
    // Upstream data may trail UTC midnight by a day.
    const closedAt = Date.UTC(year, m, 2);
    if (
      !fullRefresh &&
      entry?.closed === true &&
      Number.isSafeInteger(entry.fetchedAt) &&
      entry.fetchedAt >= closedAt &&
      entry.fetchedAt <= now &&
      now - entry.fetchedAt < 90 * 86400000 &&
      Array.isArray(entry.games) &&
      (entry.games.length || now - entry.fetchedAt < 86400000) &&
      entry.games.every(validRow)
    )
      cache[key] = entry;
  }
  for (const month of newestFirst) {
    signal.throwIfAborted();
    const key = prefix + month;
    progress("Retrieving recent games · " + month);
    let games = month === newestFirst[0] ? undefined : cache[key]?.games;
    if (!games) {
      const raw = ((await get("/games/" + month)) as Month)?.games;
      check(Array.isArray(raw));
      games = [];
      for (const g of raw) {
        check(typeof g?.rules === "string");
        if (g.rules !== "chess" || !g.end_time) continue;
        check(validRow(g));
        if (speeds.includes(g.time_class)) {
          const { url, pgn, rules, time_class, rated, end_time } = g;
          games.push({ url, pgn, rules, time_class, rated, end_time });
        }
      }
      const [year, m] = month.split("/").map(Number);
      cache[key] = {
        fetchedAt: now,
        closed: now >= Date.UTC(year, m, 2),
        games,
      };
    }
    for (const g of games) {
      if ((!speed || speed === g.time_class) && (!rated || g.rated)) {
        const id = g.url.split(/[?#]/)[0].replace(/\/$/, "");
        if (!rows.has(id)) rows.set(id, g);
      }
    }
    if (rows.size >= limit) break;
  }
  signal.throwIfAborted();
  return {
    rows: [...rows.values()]
      .sort((a, b) => b.end_time - a.end_time)
      .slice(0, limit),
    cache,
    ratings,
  };
};

function validRow(g: Row): boolean {
  return (
    g?.rules === "chess" &&
    Number.isSafeInteger(g.end_time) &&
    g.end_time > 0 &&
    typeof g.url === "string" &&
    !!g.url &&
    typeof g.pgn === "string" &&
    !!g.pgn &&
    typeof g.rated === "boolean" &&
    typeof g.time_class === "string"
  );
}
