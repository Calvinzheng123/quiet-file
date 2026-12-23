import { Chess } from "chess.js";
// Exhaust all defensive replies before labeling a forcing line.
export function forcedMate(fen: string, moves = 2) {
  const board = new Chess(fen),
    attacker = board.turn();
  function win(depth: number): boolean {
    if (board.isCheckmate()) return board.turn() !== attacker;
    if (depth <= 0 || board.isDraw()) return false;
    const turn = board.turn() === attacker;
    for (const m of board
      .moves()
      .sort((a, b) => Number(/[+#]/.test(b)) - Number(/[+#]/.test(a)))) {
      board.move(m);
      const result = win(depth - 1);
      board.undo();
      if (result === turn) return turn;
    }
    return !turn;
  }
  for (let n = 1; n <= moves; n++)
    if (win(n * 2 - 1)) return { goal: "mate", moves: n };
  return null;
}
