function unpack(fen) {
  const [board, turn, rights, ep] = fen.split(" ");
  return {
    board: board.replaceAll("/", "").replace(/\d/g, (x) => ".".repeat(+x)),
    turn,
    rights,
    ep,
  };
}
export function nearest(
  fen: string,
  positions: Record<string, string[]>,
  exclude = "",
) {
  let x = unpack(fen),
    hits = [];
  for (let [slug, frames] of Object.entries(positions)) {
    if (slug === exclude) continue;
    let best = null;
    for (let [i, f] of frames.entries()) {
      if (i === frames.length - 1 || f.split(" ")[1] !== x.turn) continue;
      let exact = f === fen,
        score = 0;
      if (exact) score = 1000;
      else {
        let y = unpack(f);
        score = x.rights === y.rights ? 3 : 0;
        for (let j = 0; j < 64; j++) {
          const p = x.board[j],
            q = y.board[j];
          if (p === q && p !== ".") score += /[pk]/i.test(p) ? 4 : 2;
          else if (p !== q) score -= 1;
        }
      }
      if (!best || score > best.score) best = { score, exact, slug, i };
      if (exact) break;
    }
    if (best) hits.push(best);
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 5);
}
