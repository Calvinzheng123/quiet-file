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
export type Options = {
  name: string;
  limit: number;
  speed: string;
  rated: boolean;
};
export type Provider = (
  o: Options,
  s: AbortSignal,
  progress: (m: string) => void,
  cache?: Record<string, Row[]>,
) => Promise<{
  rows: Row[];
  ratings: Record<string, number>;
  cache: Record<string, Row[]>;
}>;
export const speeds = ["rapid", "blitz", "bullet", "daily"];
function check(ok: unknown) {
  if (!ok) throw Error("Unexpected Chess.com response. Try importing PGN.");
}
export const chessCom: Provider = async (
  { name, limit, speed, rated },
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
  const rows = new Map<string, Row>(),
    cache: Record<string, Row[]> = {};
  const newestFirst = [...new Set<string>(list)].sort().reverse();
  for (const url of newestFirst) {
    const month = url.slice(-7);
    progress("Retrieving recent games · " + month);
    let games: Row[] =
      (url !== newestFirst[0] && old[month]) ||
      ((await get("/games/" + month)) as Month)?.games;
    check(Array.isArray(games));
    cache[month] = [];
    for (const g of games) {
      check(typeof g?.rules === "string");
      if (g.rules !== "chess" || !g.end_time) continue;
      check(
        Number.isSafeInteger(g.end_time) &&
          typeof g.url === "string" &&
          typeof g.pgn === "string" &&
          typeof g.rated === "boolean" &&
          typeof g.time_class === "string",
      );
      if (!speeds.includes(g.time_class)) continue;
      const clean = {
        url: g.url,
        end_time: g.end_time,
        pgn: g.pgn,
        rated: g.rated,
        time_class: g.time_class,
        rules: g.rules,
      };
      cache[month].push(clean);
      if ((!speed || speed === g.time_class) && (!rated || g.rated))
        rows.set(g.url, clean);
    }
    if (rows.size >= limit) break;
  }
  return {
    rows: [...rows.values()]
      .sort((a, b) => b.end_time - a.end_time)
      .slice(0, limit),
    cache,
    ratings,
  };
};
