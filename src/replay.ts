import { Chess } from "chess.js";
export function frames(moves) {
  const b = new Chess();
  return [b.fen(), ...moves.map((m) => b.move(m).after)].map((f) =>
    f.split(" ").slice(0, 4).join(" "),
  );
}
export function terminal(f) {
  let b = new Chess(f);
  return b.isCheckmate() ? "Checkmate" : b.isDraw() ? "Draw" : null;
}
