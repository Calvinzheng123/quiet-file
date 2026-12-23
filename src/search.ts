const pieces = "PNBRQKpnbrqk";
function unpack(fen: string) {
  const [placement, turn, rights, ep] = fen.split(" ");
  const board = placement
    .replaceAll("/", "")
    .replace(/\d/g, (x) => ".".repeat(+x));
  const material = new Int8Array(12);
  let open = 255,
    phase = 0;
  for (let i = 0; i < 64; i++) {
    const piece = board[i];
    if (piece === ".") continue;
    material[pieces.indexOf(piece)]++;
    if (piece === "P" || piece === "p") open &= ~(1 << (i % 8));
    else if (piece !== "k" && piece !== "K") phase++;
  }
  return { board, turn, rights, ep, material, open, phase };
}
export type Hit = {
  slug: string;
  i: number;
  score: number;
  exact: boolean;
  reason: string;
};
export function nearest(
  fen: string,
  positions: Record<string, string[]>,
  exclude = "",
) {
  const key = fen.split(" ").slice(0, 4).join(" "),
    x = unpack(key),
    hits: Hit[] = [];
  for (const [slug, frames] of Object.entries(positions)) {
    if (slug === exclude) continue;
    let best: Hit;
    const exact = frames.indexOf(key);
    if (exact >= 0 && exact < frames.length - 1) {
      hits.push({
        slug,
        i: exact,
        score: 1000,
        exact: true,
        reason: "Same placement, turn, castling and en passant rights.",
      });
      continue;
    }
    for (let i = x.turn === "w" ? 0 : 1; i < frames.length - 1; i += 2) {
      const f = frames[i],
        y = unpack(f);
      if (y.turn !== x.turn) continue;
      let score =
        (x.rights === y.rights ? 3 : 0) +
        (x.ep === y.ep ? 1 : 0) +
        (x.open === y.open ? 4 : 0) -
        Math.abs(x.phase - y.phase) * 2 -
        Math.max(0, 10 - i);
      let pawns = 0,
        shared = 0;
      for (let j = 0; j < 12; j++)
        score -= Math.abs(x.material[j] - y.material[j]) * 2;
      for (let j = 0; j < 64; j++) {
        const p = x.board[j],
          q = y.board[j];
        if (p !== q) {
          score--;
          continue;
        }
        if (p === ".") continue;
        shared++;
        if (p === "P" || p === "p") {
          pawns++;
          score += 4;
        } else score += p === "K" || p === "k" ? 5 : 2;
        if ([27, 28, 35, 36].includes(j)) score += 2;
      }
      if (!best || score > best.score)
        best = {
          slug,
          i,
          score,
          exact: false,
          reason:
            shared +
            " pieces share squares, including " +
            pawns +
            " pawns. " +
            (x.open === y.open
              ? "The open files match."
              : "The open files differ."),
        };
    }
    if (best) hits.push(best);
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 5);
}
