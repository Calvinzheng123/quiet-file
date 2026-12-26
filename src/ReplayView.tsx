import React, { useState, useEffect } from "react";
import { Chessboard as Board } from "react-chessboard";
import type { Hit } from "./search";
import { log } from "./store";
import { link, title } from "./shared";
const Engine = React.lazy(() => import("./Engine"));
function Diagram({ fen, id, flip }) {
  return (
    <div className="diagram">
      <Board
        options={{
          id,
          position: fen,
          boardOrientation: flip ? "black" : "white",
          allowDragging: false,
          showAnimations: false,
          darkSquareStyle: { backgroundColor: "#568f80" },
          lightSquareStyle: { backgroundColor: "#f0e8d4" },
        }}
      />
    </div>
  );
}
export default function Replay({ games, catalog, historical = false }) {
  let [index, I] = useState(0),
    [ply, P] = useState(
      Math.max(
        0,
        Math.min(
          games[0].moves.length,
          Math.floor(
            historical
              ? Number(new URLSearchParams(location.search).get("ply")) || 0
              : Math.min(16, games[0].moves.length - 1),
          ),
        ),
      ),
    ),
    [flip, F] = useState(false),
    [frames, B] = useState(null),
    [positions, D] = useState(null),
    [hits, H] = useState<Hit[]>([]),
    [which, W] = useState(0),
    [next, N] = useState(false),
    [err, E] = useState("");
  let g = games[index],
    hit = hits[which],
    match = hit && catalog.find((x) => x.slug === hit.slug);
  useEffect(() => {
    let valid = true;
    import("/replay.js")
      .then((lib) => {
        if (valid) B(lib.frames(g.moves));
      })
      .catch(() => E("Replay unavailable"));
    if (historical) log("game_opened", g.slug);
    return () => {
      valid = false;
    };
  }, [g]);
  function change(n) {
    query.current++;
    busy(false);
    P(n);
    H([]);
    W(0);
    N(false);
    if (historical && n === g.moves.length) log("full_replay", g.slug);
  }
  const searchWorker = React.useRef<Worker>(null),
    query = React.useRef(0);
  const [searching, busy] = useState(false);
  useEffect(() => () => searchWorker.current?.terminate(), []);
  function search() {
    E("");
    busy(true);
    try {
      const worker = (searchWorker.current ??= new Worker("/retrieve.js", {
        type: "module",
      }));
      worker.onerror = () => {
        busy(false);
        E("Position search unavailable. Try reloading.");
      };
      worker.onmessage = ({ data }) => {
        if (data.id !== query.current) return;
        busy(false);
        if (data.error) {
          E("Unable to load position index. Try again.");
          return;
        }
        D(data.positions);
        H(data.hits);
        W(0);
        N(false);
        log("historical_match_viewed", data.hits[0]?.slug);
      };
      worker.postMessage({ fen: frames[ply], id: ++query.current });
    } catch {
      busy(false);
      E("This browser could not start position search.");
    }
  }
  return (
    <>
      <small>
        {historical ? "Archive score · " + g.event : "Your completed games"}
      </small>
      <h2>
        {g.white} – {g.black}
      </h2>
      {historical ? (
        <p>
          {g.year} · {g.sides[0].opening} · {g.result} ·{" "}
          <a href={g.source}>Score source</a>
          {g.license && (
            <>
              {" "}
              · Lichess broadcast, adapted under{" "}
              <a href="https://creativecommons.org/licenses/by-sa/4.0/">
                CC BY-SA 4.0
              </a>
            </>
          )}
        </p>
      ) : (
        <select
          aria-label="Imported game"
          value={index}
          onChange={(e) => {
            B(null);
            I(+e.target.value);
            change(0);
          }}
        >
          {games.map((x, i) => (
            <option value={i} key={i}>
              {x.date?.split("-?")[0]} · {x.white} – {x.black}
            </option>
          ))}
        </select>
      )}
      <p role="status">{err}</p>
      {frames && (
        <div className="columns">
          <div>
            <Diagram id="replay" fen={frames[ply] || frames[0]} flip={flip} />
            <input
              aria-label="Move"
              type="range"
              min="0"
              max={g.moves.length}
              value={ply}
              onChange={(e) => change(+e.target.value)}
            />
            <div className="flex">
              <button disabled={!ply} onClick={() => change(ply - 1)}>
                ←
              </button>
              {ply
                ? ply + " / " + g.moves.length + " · " + g.moves[ply - 1]
                : "Start"}
              <button
                disabled={ply >= g.moves.length}
                onClick={() => change(ply + 1)}
              >
                →
              </button>
              <button onClick={() => F(!flip)}>Flip boards</button>
            </div>
            {!historical && (
              <>
                {ply < 6 && (
                  <p>
                    Play at least three moves per side to look beyond the
                    starting position.
                  </p>
                )}
                <button
                  className="primary"
                  disabled={ply < 6 || searching}
                  onClick={search}
                >
                  {searching
                    ? "Comparing positions…"
                    : "Find historical positions"}
                </button>
              </>
            )}
            <React.Suspense>
              <Engine key={index} frames={frames} ply={ply} games={games} />
            </React.Suspense>
          </div>
          <div>
            {match ? (
              <>
                <Diagram
                  id="match"
                  fen={positions[hit.slug][hit.i + Number(next)]}
                  flip={flip}
                />
                <h3>
                  {hit.exact ? "Exact position" : "Approximate structure"}
                </h3>
                <select
                  aria-label="Historical match"
                  value={which}
                  onChange={(e) => {
                    W(+e.target.value);
                    N(false);
                  }}
                >
                  {hits.map((x, i) => (
                    <option key={x.slug} value={i}>
                      {title(catalog.find((g) => g.slug === x.slug))}
                    </option>
                  ))}
                </select>
                <p>
                  {hit.reason} Similar positions can require different moves.
                  The historical move is not advice for your game.
                </p>
                <div className="flex">
                  <button onClick={() => N(!next)}>
                    {next ? "Return to position" : "Show " + match.moves[hit.i]}
                  </button>
                  <a
                    href={
                      link(match) + (match.title ? "?" : "&") + "ply=" + hit.i
                    }
                  >
                    Continue replay →
                  </a>
                </div>
              </>
            ) : (
              <>
                <h3>Game score</h3>
                <div className="buttons flex">
                  {g.moves.map((m, i) => (
                    <button
                      key={i}
                      aria-pressed={i + 1 === ply}
                      onClick={() => change(i + 1)}
                    >
                      {i % 2 ? "" : i / 2 + 1 + ". "}
                      {m}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
