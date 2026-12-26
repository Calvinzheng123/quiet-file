import { Chess, SQUARES } from "chess.js";
import book from "../data/openings.json" with { type: "json" };
export function split(text: string) {
  return text
    .trim()
    .split(/\r?\n(?=\s*\[Event ")/)
    .map((x) => x.trim())
    .filter(Boolean);
}
export function parse(pgn: string) {
  if (/\*\s*$/.test(pgn)) throw Error("Game still in progress");
  if (
    !/\[Result\s+"(?:1-0|0-1|1\/2-1\/2)"\]/.test(pgn) &&
    !/(?:1-0|0-1|1\/2-1\/2)\s*$/.test(pgn)
  )
    throw Error("Missing final result");
  const board = new Chess();
  board.loadPgn(pgn);
  const h = board.getHeaders();
  if (
    !["1-0", "0-1", "1/2-1/2"].includes(h.Result) ||
    (h.FEN && h.FEN !== new Chess().fen()) ||
    (h.Variant && !/^(standard|chess)$/i.test(h.Variant)) ||
    !board.history().length
  )
    throw Error("Requires a completed standard game from the initial position");
  return board;
}
export function structure(b: Chess, c: "w" | "b") {
  const pieces = b.board().flat().filter(Boolean),
    ours = pieces.filter((p) => p.color === c);
  const pawns = pieces.filter((p) => p.type === "p"),
    files = Array(8).fill(0);
  const mine = pawns.filter((p) => p.color === c);
  const file = (p) => p.square.charCodeAt(0) - 97;
  mine.forEach((p) => files[file(p)]++);
  const center: import("chess.js").Square[] = ["d4", "e4", "d5", "e5"];
  const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  const targets = new Map<string, number>();
  for (const enemy of pieces.filter((p) => p.color !== c && p.type !== "p")) {
    for (const square of b.attackers(enemy.square, c))
      targets.set(square, (targets.get(square) || 0) + 1);
  }
  const forkGeometry = [...targets.values()].filter((n) => n >= 2).length;
  let pinned = 0;
  const king = ours.find((p) => p.type === "k");
  const enemy = c === "w" ? "b" : "w";
  const before = b.attackers(king.square, enemy);
  for (const p of ours) {
    if (p.type === "k") continue;
    const dx = Math.abs(file(p) - file(king));
    const dy = Math.abs(Number(p.square[1]) - Number(king.square[1]));
    if (dx && dy && dx !== dy) continue;
    const copy = new Chess(b.fen());
    copy.remove(p.square);
    if (copy.attackers(king.square, enemy).some((s) => !before.includes(s)))
      pinned++;
  }
  return {
    forkGeometry,
    pinned,
    islands: files.filter((n, i) => n && !files[i - 1]).length,
    doubled: files.reduce((s, n) => s + Math.max(0, n - 1), 0),
    isolated: mine.filter((p) => !files[file(p) - 1] && !files[file(p) + 1])
      .length,
    passed: mine.filter(
      (p) =>
        !pawns.some(
          (q) =>
            q.color !== c &&
            Math.abs(file(q) - file(p)) <= 1 &&
            (Number(q.square[1]) - Number(p.square[1])) * (c === "w" ? 1 : -1) >
              0,
        ),
    ).length,
    center: mine.filter((p) => center.includes(p.square)).length,
    control: center.filter((s) => b.isAttacked(s, c)).length,
    pair: +(ours.filter((p) => p.type === "b").length === 2),
    open: ours.filter(
      (p) => p.type === "r" && !pawns.some((q) => file(p) === file(q)),
    ).length,
    shield: mine.filter(
      (p) =>
        Math.abs(file(p) - file(king)) <= 1 &&
        Number(p.square[1]) - Number(king.square[1]) === (c === "w" ? 1 : -1),
    ).length,
    balance: pieces.reduce(
      (s, p) => s + value[p.type] * (p.color === c ? 1 : -1),
      0,
    ),
    mobility: b.turn() === c ? b.moves().length : null,
  };
}
export function features(
  board: Chess,
  name: string,
  speed = "unknown",
  id = "",
) {
  const h = board.getHeaders(),
    side = ["White", "Black"].find(
      (k) => h[k]?.toLowerCase() === name.trim().toLowerCase(),
    );
  if (!side) throw Error("Enter the player name exactly as listed in the PGN");
  const c = side === "White" ? "w" : "b",
    other = c === "w" ? "Black" : "White";
  const history = board.history({ verbose: true }),
    moves = history.map((m) => m.san),
    own = history.filter((m) => m.color === c);
  let opening = h.Opening,
    eco = h.ECO;
  for (let i = 1; i <= Math.min(50, moves.length); i++) {
    const hit = book[moves.slice(0, i).join(" ")];
    if (hit) [eco, opening] = hit;
  }
  const castle = own.findIndex((m) => m.san.startsWith("O-")),
    direction = own[castle]?.san.replace(/[+#]/g, "") || "none";
  const pos =
    history[Math.min(20 + (c === "b" ? 1 : 0), history.length - 1)]?.before;
  const rating = +h[side + "Elo"] || null,
    opponentRating = +h[other + "Elo"] || null;
  let double = 0,
    discovered = 0,
    checks = 0,
    chain = 0,
    streak = 0;
  for (const m of own) {
    if (!/[+#]/.test(m.san)) {
      streak = 0;
      continue;
    }
    checks++;
    chain = Math.max(chain, ++streak);
    const b = new Chess(m.after),
      king = SQUARES.find(
        (s) => b.get(s)?.type === "k" && b.get(s)?.color !== c,
      );
    const attackers = b.attackers(king, c);
    if (attackers.length > 1) double++;
    if (m.piece !== "k" && attackers.some((s) => s !== m.to)) discovered++;
  }
  let delta = 0,
    deficit = 0;
  const units = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
  for (const m of history) {
    delta +=
      (m.color === c ? 1 : -1) *
      ((m.captured ? units[m.captured] : 0) +
        (m.promotion ? units[m.promotion] - 1 : 0));
    deficit = Math.max(deficit, -delta);
  }
  const queens = history.findIndex((m) => !/[Qq]/.test(m.after.split(" ")[0]));
  const clocks = new Map(
    board
      .getComments()
      .map((x) => [x.fen, x.comment.match(/\[%clk (\d+):(\d+):([\d.]+)\]/)]),
  );
  let times = {},
    tc = h.TimeControl?.match(/^(\d+)(?:\+(\d+))?$/);
  if (speed === "unknown" && tc) {
    const estimate = +tc[1] + 40 * (+tc[2] || 0);
    if (estimate > 0 && estimate <= 3600)
      speed = estimate < 180 ? "bullet" : estimate < 600 ? "blitz" : "rapid";
  }
  if (tc && own.length) {
    let last = +tc[1],
      spent = [],
      left = [];
    for (const m of own) {
      let x = clocks.get(m.after);
      if (!x) break;
      const now = +x[1] * 3600 + +x[2] * 60 + +x[3],
        dt = last + (+tc[2] || 0) - now;
      if (!Number.isFinite(dt) || dt < 0) break;
      spent.push(dt);
      left.push(now);
      last = now;
    }
    if (left.length === own.length)
      times = {
        seconds: spent.reduce((a, b) => a + b, 0) / left.length,
        trouble: left.filter((x) => x < 10).length / left.length,
        remaining: [left[9], left[29], last],
      };
  }
  return {
    id: id || h.Link || [h.Date, h.White, h.Black, moves.join(" ")].join("/"),
    white: h.White,
    black: h.Black,
    opponent: h[other],
    rating,
    opponentRating,
    difference: rating && opponentRating ? rating - opponentRating : null,
    date: h.Date?.replaceAll(".", "-"),
    color: c,
    speed,
    tc: h.TimeControl,
    result:
      h.Result === "1/2-1/2"
        ? "D"
        : h.Result === (c === "w" ? "1-0" : "0-1")
          ? "W"
          : "L",
    termination: h.Termination,
    moves,
    length: Math.ceil(moves.length / 2),
    opening: opening || "Unclassified",
    eco,
    first: own[0]?.san,
    line: moves.slice(0, 6).join(" "),
    direction,
    castle: castle < 0 ? null : castle + 1,
    opposite:
      castle >= 0 &&
      history.some(
        (m) =>
          m.color !== c &&
          m.san.startsWith("O-") &&
          m.san.replace(/[+#]/g, "") !== direction,
      ),
    queenEarly: +own.slice(0, 10).some((m) => m.piece === "q"),
    development: new Set(
      own
        .slice(0, 10)
        .filter(
          (m) =>
            "bn".includes(m.piece) && m.from[1] === (c === "w" ? "1" : "8"),
        )
        .map((m) => m.from),
    ).size,
    queens: queens < 0 ? null : queens + 1,
    endgame: +history.some(
      (m) => (m.after.split(" ")[0].match(/[qrbn]/gi) || []).length <= 4,
    ),
    deficit,
    checks,
    chain,
    double,
    discovered,
    captures: own.filter((m) => m.captured).length,
    promotions: own.filter((m) => m.promotion).length,
    mate: own.at(-1)?.san.endsWith("#") ? own.at(-1).piece : null,
    ...times,
    ...(pos ? structure(new Chess(pos), c) : {}),
  };
}
