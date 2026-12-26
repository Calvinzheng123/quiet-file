import React, { useState, useEffect } from "react";
import { Select, source } from "./shared";
const engineCache = new Map();
export default function Engine({ frames, ply, games }) {
  const [depth, D] = useState(8),
    [status, S] = useState(""),
    [results, R] = useState([]),
    [mode, M] = useState("Position and reply");
  const [running, setRunning] = useState(false);
  const ref = React.useRef<Worker>(null);
  function stop() {
    ref.current?.terminate();
    ref.current = null;
    setRunning(false);
  }
  useEffect(() => stop, []);
  const position = mode === "Position and reply" ? ply : null;
  useEffect(() => {
    stop();
    R([]);
    S("");
  }, [position, mode]);
  async function run() {
    setRunning(true);
    let worker: Worker;
    S("Loading Stockfish…");
    R([]);
    try {
      worker = new Worker("/stockfish.js");
      ref.current = worker;
      worker.onerror = fail;
      const lib = await import("/replay.js");
      if (ref.current !== worker) return;
      let batch =
        mode === "Recent 3"
          ? games.slice(0, 3).map((g) => lib.frames(g.moves))
          : [frames];
      let queue = batch.flatMap((list, j) =>
        list
          .map((fen, i) => ({ fen, i, j }))
          .filter(
            (x) =>
              mode !== "Position and reply" || [ply, ply + 1].includes(x.i),
          ),
      );
      const completed = [];
      let score = null;
      function fail() {
        if (ref.current !== worker) return;
        stop();
        S("Engine unavailable. Replay still works.");
      }

      function advance() {
        if (worker !== ref.current) return;
        while (queue.length) {
          let { fen, i, j } = queue[0],
            key = depth + fen,
            terminal = lib.terminal(fen);
          if (terminal || engineCache.has(key)) {
            completed.push({
              i,
              j,
              ...(terminal ? { text: terminal } : engineCache.get(key)),
            });
            queue.shift();
            continue;
          }
          S(
            "Analyzing " +
              (completed.length + 1) +
              " / " +
              (queue.length + completed.length),
          );
          worker.postMessage(
            "position fen " + fen + " 0 " + (1 + Math.floor(i / 2)),
          );
          worker.postMessage("go depth " + depth);
          return;
        }
        stop();
        S("Analysis complete · depth " + depth);
        R(completed);
      }
      worker.onmessage = ({ data }) => {
        if (ref.current !== worker) return;
        if (data === "uciok") {
          worker.postMessage("setoption name Hash value 16");
          worker.postMessage("isready");
        }
        if (data === "readyok") advance();
        const hit = data.match(/score (cp|mate) (-?\d+)/);
        if (hit) score = [hit[1], +hit[2]];
        if (data.startsWith("bestmove")) {
          if (!score) return fail();
          let { fen } = queue[0],
            v = score[1] * (fen.includes(" w ") ? 1 : -1);
          engineCache.set(depth + fen, {
            text: score[0] === "mate" ? "Mate " + v : (v / 100).toFixed(2),
            cp: score[0] === "cp" ? v : null,
            mate: score[0] === "mate" ? v : null,
            best: data.split(" ")[1],
          });
          score = null;
          advance();
        }
      };
      worker.postMessage("uci");
    } catch {
      if (worker && worker !== ref.current) return;
      stop();
      S("WebAssembly unavailable.");
    }
  }
  return (
    <details>
      <summary>Analyze with Stockfish</summary>
      <p>
        Local, single thread · 7 MB on first use. Positive scores favor White.
        Mate sign indicates the winning side. Candidate moves use coordinate
        notation. Shallow searches can miss tactics.
      </p>
      <div className="flex">
        <Select
          label="Depth"
          value={depth}
          set={(x) => D(+x)}
          items={[6, 8, 10, 12]}
        />
        <Select
          label="Scope"
          items={["Position and reply", "Whole game", "Recent 3"]}
          value={mode}
          set={M}
        />
        {running ? (
          <button
            onClick={() => {
              stop();
              S("Cancelled");
            }}
          >
            Cancel analysis
          </button>
        ) : (
          <button onClick={run}>Run Stockfish</button>
        )}
      </div>
      <p role="status">{status}</p>
      {results[0]?.cp != null && (
        <div className="evaluation">
          White evaluation · {results[0].text}
          <meter
            min="-1000"
            max="1000"
            aria-label="White evaluation in centipawns"
            value={results[0].cp}
          />
        </div>
      )}
      {results.map(({ i, j, text, best, cp, mate }, n) => {
        let prev = results[n - 1];
        return (
          <p key={n}>
            Game {j + 1} · ply {i} · {text} {best && " · candidate " + best}
            {prev?.j === j &&
            prev.cp != null &&
            cp != null &&
            Math.abs(cp - prev.cp) >= 150
              ? " · large change"
              : ""}
            {prev?.j === j &&
            prev.mate != null &&
            Math.sign(prev.mate) === (i % 2 ? 1 : -1) &&
            text !== "Checkmate" &&
            Math.sign(mate) !== Math.sign(prev.mate)
              ? " · previously detected mate no longer found at this depth"
              : ""}
          </p>
        );
      })}
      <a href="/Copying.txt">GPLv3</a> ·{" "}
      <a href={source}>Stockfish.js 17.1 source</a>
    </details>
  );
}
