import { chessCom, speeds } from "./api";
import { storage, get, put, log } from "./store";
import React, { useState, useEffect } from "react";
import { Chessboard as Board } from "react-chessboard";
const proxy = typeof USE_PROXY !== "undefined" && USE_PROXY;
const path =
  typeof document === "undefined"
    ? "/"
    : document.body.dataset.path || location.pathname;
const steps = [
  "Finding your profile",
  "Retrieving recent games",
  "Analyzing your openings",
  "Building your playing profile",
  "Finding historical matches",
  "Generating recommendations",
];
const json = async (url) => {
  const r = await fetch("/" + url + ".json");
  if (!r.ok) throw Error("Archive unavailable");
  return r.json();
};
const count = (a, k) =>
  Object.entries<number>(
    a.reduce((m, g) => {
      let x = g[k];
      if (x != null) m[x] = (m[x] || 0) + 1;
      return m;
    }, Object.create(null)),
  ).sort((a, b) => b[1] - a[1]);
const results = (a) =>
  ["W", "D", "L"]
    .map((k) => a.filter((f) => f.result === k).length + " " + k)
    .join(" · ");
const average = (a, k) => a.reduce((s, g) => s + g[k], 0) / a.length;
function Select({ label, items, value, set }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {items.map((x) => (
          <option key={x} value={x}>
            {x || "All"}
          </option>
        ))}
      </select>
    </label>
  );
}
function download(data, name) {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(data);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function Join({ profile, setProfile, catalog }) {
  let [name, N] = useState(profile?.source === "Chess.com" ? profile.name : ""),
    [limit, L] = useState(profile?.limit || 100),
    [speed, S] = useState(profile?.speed || ""),
    [fullRefresh, setFullRefresh] = useState(false),
    [rated, R] = useState(profile?.rated || false),
    [file, F] = useState(null),
    [progress, P] = useState(""),
    [err, E] = useState(""),
    [controller, C] = useState(null);
  async function run(e) {
    e.preventDefault();
    E("");
    const c = new AbortController(),
      signal = c.signal;
    C(c);
    let worker;
    try {
      let opts = {
        name: file ? name.trim() : name.trim().toLowerCase(),
        limit,
        speed,
        rated,
        fullRefresh,
      };
      if (!opts.name) throw Error("Enter your username or PGN player name.");
      P(file ? "Reading PGN" : steps[0]);
      if (file?.size > 12000000)
        throw Error("Split your PGN into files below 12 MB.");
      let { rows, ratings, cache } = file
        ? { rows: [], ratings: {}, cache: {} }
        : await chessCom(
            opts,
            signal,
            P,
            profile?.name.toLowerCase() === opts.name.toLowerCase()
              ? profile.cache
              : {},
          );
      if (!file && !rows.length)
        throw Error("No completed standard games match these filters.");
      const pgn = await file?.text();
      signal.throwIfAborted();
      let { games, error, skipped } = await new Promise<any>(
        (resolve, reject) => {
          worker = new Worker("/worker.js");
          worker.onmessage = ({ data }) =>
            data.progress ? P(data.progress) : resolve(data);
          worker.onerror = () => reject(Error("Unable to analyze this file."));
          signal.addEventListener("abort", () => reject(signal.reason));
          worker.postMessage({ rows, name: opts.name, pgn, limit });
        },
      );
      if (!games.length) throw Error(error || "No valid games in this file.");
      P(steps[3]);
      let p = {
        ...opts,
        ratings,
        games,
        cache,
        skipped,
        source: file ? "PGN" : "Chess.com",
        synced: new Date().toISOString(),
        openings: count(games, "opening"),
      };
      await new Promise((r) => setTimeout(r, 0));
      signal.throwIfAborted();
      P(steps[4]);
      let library = catalog || (await json("catalog"));
      let matches = twins(games, library);
      P(steps[5]);
      await new Promise((r) => setTimeout(r, 0));
      rank(games, library, {}, matches);
      signal.throwIfAborted();
      try {
        await storage("save", p);
      } catch {
        alert("Storage unavailable. Profile is temporary for this page.");
      }
      log("account_imported");
      setProfile(p);
      F(null);
    } catch (ex) {
      E(signal.aborted ? "Import cancelled." : ex.message);
    } finally {
      worker?.terminate();
      C(null);
      P("");
    }
  }
  return (
    <section className="join" id="connect">
      <small>Personal archive · optional</small>
      <h2>Discover chess history through your own games.</h2>
      <p>
        Import a PGN to explore your openings and find historical matches.
        Chess.com username import is experimental and may be unavailable in this
        browser.
      </p>
      <form style={{ display: "block" }} onSubmit={run}>
        <div className="flex">
          <label>
            {file ? "Player name in PGN" : "Chess.com username"}
            <input
              required
              value={name}
              onChange={(e) => N(e.target.value)}
              placeholder="Username"
            />
          </label>
          <Select
            label="Games"
            items={[25, 50, 100, 250, 500]}
            value={limit}
            set={(x) => L(+x)}
          />
          {!file && (
            <>
              <Select
                label="Time control"
                items={["", ...speeds]}
                value={speed}
                set={S}
              />
              <label>
                <input
                  type="checkbox"
                  checked={rated}
                  onChange={(e) => R(e.target.checked)}
                />
                Rated only
              </label>
              {profile?.source === "Chess.com" && (
                <label>
                  <input
                    type="checkbox"
                    checked={fullRefresh}
                    onChange={(e) => setFullRefresh(e.target.checked)}
                  />
                  Full refresh
                </label>
              )}
            </>
          )}
          <button className="primary" disabled={!!controller}>
            {profile && profile.name === name && !file
              ? "Refresh games"
              : "Analyze my games"}
          </button>
        </div>
        <details open>
          <summary>Import PGN</summary>
          <p>
            Choose completed standard games and enter your name as it appears in
            the file. Selecting a file replaces the API request.
          </p>
          <input
            aria-label="PGN file"
            type="file"
            accept=".pgn,.txt"
            onChange={(e) => F(e.target.files[0])}
          />
        </details>
      </form>
      {controller && (
        <div role="status" className="flex">
          {progress}
          <button onClick={() => controller.abort()}>Cancel</button>
        </div>
      )}
      {err && (
        <p role="alert" className="alert">
          {err}
        </p>
      )}
      <p className="muted">
        We request public profile, ratings and monthly game archives{" "}
        {proxy
          ? "through this site’s public-data relay from Chess.com"
          : "directly from Chess.com"}
        . Only completed standard games are analyzed. Files and profiles stay in
        this browser. A public name does not verify ownership. Quiet File is
        independent and is not affiliated with or endorsed by Chess.com.
      </p>
      <a href="/games/">Continue without connecting →</a>
    </section>
  );
}
function Profile({ a, p }) {
  return (
    <>
      <small>
        {p.source} · synced {new Date(p.synced).toLocaleString()}
      </small>
      <h1>{p.name}</h1>
      <p>
        {a.length} of {p.games.length} games ·{" "}
        {Object.entries(p.ratings)
          .map(([k, v]) => k + " " + v)
          .join(" · ") || "Ratings unavailable"}
        {p.skipped
          ? " · " + p.skipped + " invalid or unmatched games skipped"
          : ""}
      </p>
      {a.length < 20 && (
        <p className="alert">
          Small sample. Results may change substantially with more games.
        </p>
      )}
      {!!a.length && (
        <div className="columns">
          <section>
            <small>Wins · draws · losses</small>
            <h3>{results(a)}</h3>
            {["w", "b"].map((c) => (
              <p key={c}>
                {c === "w" ? "White" : "Black"} ·{" "}
                {results(a.filter((g) => g.color === c))}
              </p>
            ))}
            <h3>Playing tendencies</h3>
            <p>
              {average(a, "length").toFixed(1)} moves per game ·{" "}
              {average(a, "checks").toFixed(1)} checks and{" "}
              {average(a, "captures").toFixed(1)} captures by you per game.
            </p>
            {[
              [
                "endgame",
                "Reached four or fewer non-pawn pieces besides kings",
              ],
              ["queenEarly", "Moved your queen by move ten"],
              ["double", "Delivered a double check"],
              ["opposite", "Castled on opposite wings"],
            ].map(([k, label]) => (
              <Meter
                key={k}
                label={label}
                n={a.filter((g) => g[k]).length}
                total={a.length}
              />
            ))}
            <p>
              Castling ·{" "}
              {count(a, "direction")
                .map(([k, v]) => k + " × " + v)
                .join(" · ")}
            </p>
            <details>
              <summary>How you start games</summary>
              <p>
                First moves ·{" "}
                {count(a, "first")
                  .slice(0, 4)
                  .map(([k, n]) => k + " × " + n)
                  .join(" · ")}
              </p>
              <p>Common lines through six plies</p>
              {count(
                a.filter((g) => g.moves.length >= 6),
                "line",
              )
                .slice(0, 3)
                .map(([k, n]) => (
                  <p key={k}>
                    {k} × {n}
                  </p>
                ))}
              <p>
                Development · {average(a, "development").toFixed(1)} distinct
                home squares vacated by minor pieces by move ten on average.
              </p>
            </details>
            <details>
              <summary>Time management</summary>
              <p>
                {a.some((g) => g.seconds != null)
                  ? average(
                      a.filter((g) => g.seconds != null),
                      "seconds",
                    ).toFixed(1) +
                    " seconds per move (mean of games with complete clocks)."
                  : "No reliable full clock series."}
              </p>
            </details>
          </section>
          <section>
            <small>Repertoire · {count(a, "opening").length} families</small>
            <p>
              Longest matching opening line. Expand to see results by color.
              Score counts draws as half and adds one win and one loss for
              stability after five games.
            </p>
            {count(a, "opening")
              .slice(0, 12)
              .map(([k, n]) => {
                let b = a.filter((g) => g.opening === k);
                return (
                  <details key={k}>
                    <summary>
                      {k} · {n}
                    </summary>
                    {["w", "b"].map((c) => (
                      <p key={c}>
                        {c === "w" ? "White" : "Black"} ·{" "}
                        {results(b.filter((g) => g.color === c))}
                      </p>
                    ))}
                    {n >= 5
                      ? "Smoothed score " +
                        Math.round(
                          (100 *
                            (1 +
                              b.reduce(
                                (s, g) => s + { W: 1, D: 0.5, L: 0 }[g.result],
                                0,
                              ))) /
                            (n + 2),
                        ) +
                        "%"
                      : "Too few games for a score"}
                  </details>
                );
              })}
          </section>
        </div>
      )}
    </>
  );
}
function Meter({ label, n, total }) {
  return (
    <div>
      {label} · {n}/{total}
      <div className="bar">
        <div style={{ width: (n / total) * 100 + "%" }} />
      </div>
    </div>
  );
}
export function Study() {
  const [p, set] = useState(null),
    [loaded, ready] = useState(false),
    [off, O] = useState(get("off", false)),
    [catalog, B] = useState(null),
    [err, E] = useState(""),
    [speed, S] = useState(""),
    [color, C] = useState(""),
    [from, F] = useState(""),
    [to, T] = useState("");
  useEffect(() => {
    storage("read")
      .then(set)
      .catch(() => E("Local storage unavailable."))
      .finally(() => ready(true));
  }, []);
  useEffect(() => {
    if (["/games/", "/about/"].includes(path)) return;
    if (
      (p && !off) ||
      [
        "/library/",
        "/for-you/",
        "/positions/",
        "/chess-dna/",
        "/collections/",
      ].includes(path)
    )
      json("catalog")
        .then(B)
        .catch((e) => E(e.message));
  }, [p, off]);
  let a =
    p?.games.filter(
      (g) =>
        (!speed || speed === g.speed) &&
        (!color || g.color === color[0].toLowerCase()) &&
        (!(from || to) || /^\d{4}-\d{2}-\d{2}$/.test(g.date)) &&
        (!from || g.date >= from) &&
        (!to || g.date <= to),
    ) || [];
  async function clear(all) {
    try {
      await storage("delete");
      engineCache.clear();
      if (all) {
        for (let k of Object.keys(localStorage))
          if (k.startsWith("study:") || k.startsWith("qf:"))
            localStorage.removeItem(k);
      }
      location.reload();
    } catch {
      E("Could not clear storage. Clear site data in browser settings.");
    }
  }
  const active = p && !off,
    profile = path === "/profile/",
    home = path === "/";
  if (["/games/", "/about/"].includes(path))
    return (
      <div className="study">
        <Discover catalog={[]} a={[]} />
      </div>
    );
  if (!loaded) return null;
  return (
    <div className="study">
      <div role="status" id="warning">
        {err}
      </div>
      {off && (
        <p>
          Personalization is disabled. <a href="/profile/">Manage settings</a>
        </p>
      )}
      {active && profile && (
        <>
          <div className="flex">
            <Select
              label="Time control"
              items={["", ...new Set(p.games.map((g) => g.speed))]}
              value={speed}
              set={S}
            />
            <Select
              label="Color"
              items={["", "White", "Black"]}
              value={color}
              set={C}
            />
            <label>
              From
              <input type="date" onChange={(e) => F(e.target.value)} />
            </label>
            <label>
              Through
              <input type="date" onChange={(e) => T(e.target.value)} />
            </label>
          </div>
          <Profile a={a} p={p} />
        </>
      )}
      {active && (
        <div className="flex">
          <a href="/profile/">My profile</a>
          <a href="/chess-dna/">Find Your Historical Twin</a>
          <a href="/positions/">Compare positions →</a>
        </div>
      )}
      {catalog && (!active || a.length > 0) && (
        <Discover a={active ? a : []} catalog={catalog} />
      )}
      {(profile || (home && !active)) && (
        <Join
          key={p?.synced}
          profile={p}
          setProfile={(x) => {
            set(x);
            window.scrollTo(0, 0);
          }}
          catalog={catalog}
        />
      )}
      {profile && (
        <section>
          <h3>Local data</h3>
          <p>
            Import another name to replace the current profile. Disconnect
            removes games and cached archives. Delete also clears bookmarks,
            progress and preferences.
          </p>
          <div className="flex">
            {p && (
              <>
                <button
                  onClick={() =>
                    download(
                      new Blob([
                        JSON.stringify({ ...p, cache: undefined }, null, 2),
                      ]),
                      "quiet-profile.json",
                    )
                  }
                >
                  Export my profile
                </button>
                <button onClick={() => clear(false)}>Disconnect</button>
              </>
            )}
            <button
              onClick={() => {
                put("off", !off);
                O(!off);
              }}
            >
              {off ? "Enable" : "Disable"} personalization
            </button>
            <button
              onClick={() => {
                put("feedback", {});
                put("events", []);
                location.reload();
              }}
            >
              Reset recommendations
            </button>
            <button
              onClick={() =>
                confirm("Erase all Quiet File data in this browser?") &&
                clear(true)
              }
            >
              Delete my data
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
import { twins, rank, era, recommend } from "./model";
import type { Hit } from "./search";
const link = (g) =>
  g.title ? "/games/" + g.slug + "/" : "/library/?game=" + g.slug;
const title = (g) => g.white + " – " + g.black + " · " + g.year;
function card(m) {
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1350;
  let ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0b1215";
  ctx.fillRect(0, 0, 1080, 1350);
  for (let i = 0; i < 64; i++) {
    ctx.fillStyle = (i + Math.floor(i / 8)) % 2 ? "#568f80" : "#f0e8d4";
    ctx.fillRect(80 + (i % 8) * 44, 100 + Math.floor(i / 8) * 44, 44, 44);
  }
  for (let [i, line] of [
    "QUIET FILE   /   CHESS DNA",
    "My historical twin",
    m.name,
    "Similarity index   " + m.score.toFixed(3),
    "Based on " + m.b.length + " tournament and match games",
    "Playing tendencies only · no strength comparison",
  ].entries()) {
    ctx.fillStyle = i === 2 ? "#e8bc70" : "#f5f0e6";
    ctx.font = (i === 2 ? 84 : i === 1 ? 56 : 34) + "px Georgia";
    ctx.fillText(line, 80, 580 + i * 125, 920);
  }
  canvas.toBlob((blob) => download(blob, "quiet-file.png"));
}
function Matches({ matches, full = false }) {
  return (
    <section>
      <small>Master archive</small>
      <h2>Find Your Historical Twin</h2>
      {!matches.length ? (
        <p>
          Import at least ten completed games to compare tendencies.{" "}
          <a href="/profile/">Import games →</a>
        </p>
      ) : (
        <>
          <p>
            Closer to 1 means more shared tendencies, not equal strength or
            probability. We compare each color separately. A small set of elite
            matches limits this comparison. Fast games, eras and opponent
            strength can change the picture.
          </p>
          <details>
            <summary>How the index works</summary>
            <p>
              Three quarters of the score comes from numerical tendencies such
              as development, pawn structure and game length. The rest measures
              overlap in openings, first moves and castling. We require 20
              tournament and match games, six per color and two opponents.
              Positional values use the position before move 11. The examples
              below compare overall averages.
            </p>
          </details>
          {matches.slice(0, full ? 5 : 1).map((m) => (
            <div className="row twin" key={m.name}>
              <small>
                {m.b.length} games · index {m.score.toFixed(3)}
              </small>
              <h3>{m.name}</h3>
              <div className="bar">
                <div style={{ width: m.score * 100 + "%" }} />
              </div>
              {m.facts.map(([k, u, v], i) => (
                <p key={i}>
                  {i ? "Largest gap" : "Closest tendency"} · {labels[k] || k}{" "}
                  per game, you {u.toFixed(2)} / master {v.toFixed(2)}
                </p>
              ))}
              <a href={link({ slug: (m.shared || m.b[0]).slug })}>
                {m.shared
                  ? "Shared opening · " + m.shared.opening
                  : "Study a game"}{" "}
                →
              </a>
            </div>
          ))}
          <div className="flex">
            <button onClick={() => card(matches[0])}>
              Download anonymous PNG
            </button>
            {!full && <a href="/chess-dna/">See all matches →</a>}
          </div>
        </>
      )}
    </section>
  );
}
const labels = {
  pinned: "pieces pinned to king",
  deficit: "maximum material deficit",
  length: "moves",
  castle: "castling move",
  queenEarly: "early queen moves (fraction)",
  endgame: "endgames (fraction)",
  pair: "bishop pair retained (fraction)",
  shield: "pawns shielding king",
  queens: "plies until both queens leave",
  control: "central squares attacked",
  open: "rooks on open files",
  balance: "material balance",
  development: "minor pieces developed",
  center: "central pawns",
  isolated: "isolated pawns",
  doubled: "extra doubled pawns",
};
function Discover({ a, catalog }) {
  let [feedback, U] = useState(get("off", false) ? {} : get("feedback", {}));
  if (path === "/about/")
    return (
      <p>
        <a href="/credits.txt">Game data and software credits</a> ·{" "}
        <a href="/profile/">Manage imported games and privacy →</a> ·{" "}
        <a href="/Copying.txt">Stockfish.js GPLv3</a> ·{" "}
        <a href={source}>Corresponding source</a> · Opening taxonomy from{" "}
        <a href="https://github.com/lichess-org/chess-openings">
          Lichess (CC0)
        </a>
      </p>
    );
  if (path === "/games/")
    return (
      <a href="/library/">
        Browse all historical scores by era, opening or player →
      </a>
    );
  if (path === "/library/" || path === "/collections/")
    return <Library catalog={catalog} />;
  if (path === "/positions/")
    return a.length ? (
      <Replay key="own" games={a} catalog={catalog} />
    ) : (
      <a href="/profile/">Import completed games to compare positions →</a>
    );
  let matches = twins(a, catalog);
  if (path === "/chess-dna/") return <Matches full matches={matches} />;
  return (
    <Picks
      a={a}
      matches={matches}
      catalog={catalog}
      feedback={feedback}
      update={U}
    />
  );
}
function Picks({ a, matches, catalog, feedback, update }) {
  const [level, levelChange] = useState("");
  const [explore, toggle] = useState(false);
  const [recent] = useState(() =>
    get("off", false)
      ? []
      : get("events", [])
          .filter(
            (e) =>
              e.event === "recommendation_shown" || e.event === "game_opened",
          )
          .slice(-12)
          .map((e) => e.game),
  );
  const picks = recommend(
    a,
    catalog,
    feedback,
    matches,
    path === "/for-you/" ? 8 : 3,
    level,
    Math.floor(Date.now() / 86400000),
    recent,
    explore,
  );
  useEffect(() => {
    for (const { g } of picks) log("recommendation_shown", g.slug);
  }, [picks.map((x) => x.g.slug).join()]);
  const challenge =
    picks.find((x) => x.g.title)?.g ||
    catalog.find((g) => g.title && !feedback[g.slug]);
  return (
    <>
      <section>
        <small>Quiet File · study list</small>
        <h2>{a.length ? "Selected for your games" : "Start exploring"}</h2>
        <Select
          label="Preferred challenge level"
          items={["", "Introductory", "Intermediate", "Advanced"]}
          value={level}
          set={levelChange}
        />
        {!!a.length && (
          <label>
            <input
              type="checkbox"
              checked={explore}
              onChange={(e) => toggle(e.target.checked)}
            />
            Explore unfamiliar openings with similar positions
          </label>
        )}
        {!a.length && (
          <p>
            Explore different eras and themes, or{" "}
            <a href="/profile/">import games for personal matches</a>.
          </p>
        )}
        {picks.map(({ g, reason }) => (
          <div key={g.slug} className="row">
            <small>
              {g.title ? "Guided story" : "Archive score"} · {g.sides[0].eco}
            </small>
            <h3>
              <a
                onClick={() => log("recommendation_clicked", g.slug)}
                href={link(g)}
              >
                {title(g)}
              </a>
            </h3>
            <p>{reason}</p>
            {!get("off", false) && (
              <div className="flex buttons">
                {[
                  "More like this",
                  "Less like this",
                  "Already studied",
                  "Save for later",
                  "Not interested",
                ].map((action) => (
                  <button
                    key={action}
                    aria-pressed={feedback[g.slug] === action}
                    onClick={() => {
                      let next = {
                        ...feedback,
                        [g.slug]:
                          feedback[g.slug] === action ? undefined : action,
                      };
                      update(next);
                      put("feedback", next);
                      log("recommendation_feedback", g.slug, next[g.slug]);
                    }}
                  >
                    {action}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {!picks.length && (
          <p>Study list exhausted. Reset recommendations in My Profile.</p>
        )}
        {challenge && (
          <a href={link(challenge) + "?mode=challenge"}>
            Try a challenge · {challenge.title} →
          </a>
        )}
        {catalog
          .filter((g) => feedback[g.slug] === "Save for later")
          .map((g) => (
            <p key={g.slug}>
              <a href={link(g)}>Saved · {title(g)}</a>
            </p>
          ))}
        {a.length > 0 && (
          <p>
            Explore your most frequent openings ·{" "}
            {count(a, "opening")
              .slice(0, 3)
              .map(([k]) => (
                <a href={"/library/?q=" + encodeURIComponent(k)} key={k}>
                  {k} →{" "}
                </a>
              ))}
          </p>
        )}
        <p>
          <a href="/library/">Explore the historical timeline →</a>
        </p>
      </section>
      <Matches matches={matches} />
    </>
  );
}
const periods = [
  "Before 1886 · Romantic play",
  "1886–1944 · Early world champions",
  "1945–1971 · Postwar chess",
  "1972–1996 · Global rivalries",
  "Since 1997 · Computer era",
];
const descriptions = [
  "Open games and direct attacks feature in these exhibition and tournament scores.",
  "Trace defensive technique and the challenge to classical center occupation.",
  "Compare Soviet championship preparation with the international field of 1948.",
  "Study the match strategies of Fischer, Spassky, Karpov and Kasparov.",
  "From Deep Blue to modern title matches, search for changes in opening preparation.",
];
function Library({ catalog }) {
  const [q, Q] = useState(new URLSearchParams(location.search).get("q") || ""),
    [period, Y] = useState(""),
    [group, G] = useState("");
  const [shown, show] = useState(40);
  const slug = new URLSearchParams(location.search).get("game");
  const game = catalog.find((g) => g.slug === slug);
  if (game) return <Replay games={[game]} historical catalog={catalog} />;
  const groups = {
    "The Greatest Queen Sacrifices": (g) =>
      g.tags?.includes("Queen sacrifices"),
    "Kings Forced Across the Board": (g) =>
      /lasker-thomas|kasparov-topalov/.test(g.slug),
    "Games Under 20 Moves": (g) => g.moves.length <= 38,
    "The Immortal Games": (g) =>
      /anderssen-kieseritzky|kasparov-topalov/.test(g.slug),
    "Games Featured on Quiet File": (g) =>
      /reti-tartakower|morphy-opera/.test(g.slug),
    "Human vs. Machine": (g) => g.slug.includes("deep-blue"),
    "World Championship Turning Points": (g) =>
      g.tags?.includes("World championships"),
    "Brilliant Defensive Resources": (g) => g.tags?.includes("Defense"),
    "Famous Endgames": (g) =>
      ["match-1972-1", "match-1972-13"].includes(g.slug),
    "The Evolution of Chess Strategy": (g) =>
      /morphy|steinitz|botvinnik|karpov|anand/.test(g.slug) && g.title,
  };
  let list = catalog
    .filter(
      (g) =>
        (!group || groups[group](g)) &&
        (!period || periods[era(g)] === period) &&
        [title(g), g.sides[0].opening, g.sides[0].eco, ...(g.tags || [])]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) => a.year - b.year);
  return (
    <section>
      <small>Historical timeline</small>
      <h2>Explore the archive</h2>
      <div className="flex">
        <Select label="Era" items={["", ...periods]} value={period} set={Y} />
        <Select
          label="Collection"
          items={["", ...Object.keys(groups)]}
          value={group}
          set={G}
        />
        <label>
          Player, year, opening or theme
          <input type="search" value={q} onChange={(e) => Q(e.target.value)} />
        </label>
      </div>
      <p>
        {descriptions[periods.indexOf(period)]} {list.length} games · Scores
        marked “archive” have been checked for legal moves only.
      </p>
      {(path === "/collections/" ? list.slice(0, 4) : list.slice(0, shown)).map(
        (g) => (
          <div key={g.slug} className="row">
            <a href={link(g)}>{title(g)}</a> · {g.sides[0].opening}{" "}
            <span> / {g.title || "archive"}</span>
          </div>
        ),
      )}
      {path === "/library/" ? (
        shown < list.length && (
          <button onClick={() => show(shown + 40)}>Show more scores</button>
        )
      ) : (
        <a href="/library/">Full timeline →</a>
      )}
    </section>
  );
}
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
function Replay({ games, catalog, historical = false }) {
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
      const worker = (searchWorker.current ??= new Worker("/retrieve.js"));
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
            <Engine
              key={index + "-" + ply}
              frames={frames}
              ply={ply}
              games={games}
            />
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
const source =
  "https://github.com/nmrugg/stockfish.js/tree/602fd7e1a571a2be71f242942db90483731f2a1f";
const engineCache = new Map();
export function Engine({ frames, ply, games }) {
  const [depth, D] = useState(8),
    [status, S] = useState(""),
    [results, R] = useState([]),
    [mode, M] = useState("Position and reply");
  const ref = React.useRef(null);
  function stop() {
    ref.current?.terminate();
    ref.current = null;
  }
  useEffect(() => stop, []);
  async function run() {
    S("Loading Stockfish…");
    R([]);
    try {
      const worker = new Worker("/stockfish-17.1-lite-single-03e3232.js");
      ref.current = worker;
      const lib = await import("/replay.js");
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
        stop();
        S("Engine unavailable. Replay still works.");
      }
      worker.onerror = fail;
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
        {ref.current ? (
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
