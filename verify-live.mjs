import { execFileSync } from "node:child_process";
import { features, parse } from "./src/features.ts";
const agent = "QuietFile/1.0 (https://github.com/Calvinzheng123/quiet-file)";
for (const name of ["erik", "hikaru", "quiet-file-nonexistent-82759"]) {
  function get(path) {
    const result = execFileSync(
      "curl",
      [
        "--max-time",
        "35",
        "-sS",
        "-A",
        agent,
        "-w",
        "\n%{http_code}",
        "https://api.chess.com/pub/player/" + name + path,
      ],
      { maxBuffer: 100e6, encoding: "utf8" },
    );
    const code = result.slice(-3);
    console.log(name, path, code);
    if (code !== "200") throw Error(code);
    return JSON.parse(result.slice(0, -4));
  }
  try {
    let profile = get(""),
      stats = get("/stats"),
      list = get("/games/archives").archives;
    console.log(
      profile.username,
      list.length,
      Object.keys(stats).filter((x) => stats[x].last?.rating),
    );
    let counts = {},
      checked = 0;
    for (const url of list.slice(-2).reverse()) {
      let { games } = get("/games/" + url.slice(-7));
      for (const game of games) {
        const k = [game.rules, game.time_class, game.rated].join(":");
        counts[k] = (counts[k] || 0) + 1;
        if (game.rules !== "chess" || !game.end_time || checked >= 25) continue;
        let f = features(parse(game.pgn), name, game.time_class, game.url);
        let player = game[f.color === "w" ? "white" : "black"];
        if (
          player.username.toLowerCase() !== name ||
          player.rating !== f.rating ||
          (player.result === "win") !== (f.result === "W")
        )
          throw Error("Mismatch");
        checked++;
      }
    }
    console.log({ counts, checked });
  } catch (e) {
    console.log(e.message.slice(0, 75));
  }
}
