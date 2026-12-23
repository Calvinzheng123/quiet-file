import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import fs from "node:fs";
import catalog from "./dist/catalog.json" with { type: "json" };
import positions from "./dist/positions.json" with { type: "json" };
const game = catalog.find((g) => g.slug === process.argv[2]);
const depth = Number(process.argv[3] || 10);
if (!game || !Number.isInteger(depth) || depth < 4 || depth > 20)
  throw Error("Specify one catalog slug and depth 4–20");
const engine = spawn("stockfish", [], { stdio: ["pipe", "pipe", "inherit"] });
const output = createInterface({ input: engine.stdout })[
  Symbol.asyncIterator
]();
async function until(command, end) {
  engine.stdin.write(command + "\n");
  let score;
  for (;;) {
    const { value, done } = await output.next();
    if (done) throw Error("Stockfish exited early");
    const hit = value.match(/score (cp|mate) (-?\d+)/);
    if (hit) score = { unit: hit[1], value: +hit[2] };
    if (value.startsWith(end)) return { score, best: value.split(" ")[1] };
  }
}
try {
  await until("uci", "uciok");
  await until("setoption name Threads value 1\nisready", "readyok");
  let results = [];
  for (let i of game.critical) {
    const fen = positions[game.slug][i];
    let { score, best } = await until(
      "position fen " +
        fen +
        " 0 " +
        (1 + Math.floor(i / 2)) +
        "\ngo depth " +
        depth,
      "bestmove",
    );
    if (score)
      results.push({
        ply: i,
        best,
        unit: score.unit,
        white: score.value * (i % 2 ? -1 : 1),
      });
  }
  fs.writeFileSync(
    "dist/" + game.slug + ".analysis.json",
    JSON.stringify({ depth, results }, null, 2),
  );
  console.log(results.length, "positions evaluated");
} finally {
  engine.stdin.end("quit\n");
}
