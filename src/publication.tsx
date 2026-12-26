import React, { useEffect, useRef, useState } from "react";
import { Chess } from "chess.js";
import { Chessboard } from "react-chessboard";
import {
  ArrowRight,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  FlipVertical2,
  Maximize,
  Menu,
  Pause,
  Play,
  Search,
  Share2,
} from "lucide-react";
import type rawStories from "../archive.json";
import { log, storage } from "./store";
type Story = (typeof rawStories)[number] & { video?: string };
type Summary = Omit<Story, "frames" | "notes" | "moves" | "uci"> & {
  plies: number;
};
declare const STORY_INDEX: Summary[];
const stories = STORY_INDEX;
const StudyPanel = React.lazy(() =>
  import("./app").then((module) => ({ default: module.Study })),
);
const Engine = React.lazy(() => import("./Engine"));
function Study() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted ? (
    <React.Suspense>
      <StudyPanel />
    </React.Suspense>
  ) : null;
}
function StoryViewer({ g, daily = false, day = 0 }) {
  const [game, setGame] = useState<Story>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/stories/" + g.slug + ".json", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw Error("Story unavailable");
        return response.json();
      })
      .then(setGame)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [g.slug]);
  if (failed)
    return (
      <p>
        Game unavailable.{" "}
        <button onClick={() => location.reload()}>Retry</button>
      </p>
    );
  return game ? (
    <Viewer g={game} daily={daily} day={day} />
  ) : (
    <p>Loading game…</p>
  );
}
const players = {
  "Richard R\xE9ti": [
    "1889\u20131929",
    "Czechoslovakia",
    "A pioneer of hypermodern play, R\xE9ti often contested the center from a distance. In Vienna, watch him turn an open file into a second line of check.",
  ],
  "Paul Morphy": [
    "1837\u20131884",
    "United States",
    "The New Orleans master made rapid development a practical weapon. In Paris, count the moves it takes each side to bring both rooks into play.",
  ],
  "Adolf Anderssen": [
    "1818\u20131879",
    "Germany",
    "Winner of the London tournament in 1851, Anderssen repeatedly found ways to keep an attack moving with very little material left.",
  ],
  "Bobby Fischer": [
    "1943\u20132008",
    "United States",
    "The 1972 world champion appears here at two very different ages. Compare his knight checks against Byrne with the patient buildup against Spassky.",
  ],
  "Garry Kasparov": [
    "Born 1963",
    "Soviet Union and Russia",
    "World champion from 1985, Kasparov combined sharp opening preparation with active piece play. Follow his knight on d3 against Karpov.",
  ],
  "Anatoly Karpov": [
    "Born 1951",
    "Soviet Union and Russia",
    "Karpov became world champion in 1975. Known for restricting an opponent\u2019s options, he faced that very problem in the sixteenth game of 1985.",
  ],
  "Jos\xE9 Ra\xFAl Capablanca": [
    "1888\u20131942",
    "Cuba",
    "The Cuban world champion was renowned for simplification. Against Marshall he had to guide his king across the board before he could use his extra material.",
  ],
  "Akiba Rubinstein": [
    "1880\u20131961",
    "Poland",
    "Rubinstein\u2019s reputation rests in part on his rook endings. His game in \u0141\xF3d\u017A shows what those same pieces can do with queens still on the board.",
  ],
  "Mikhail Tal": [
    "1936\u20131992",
    "Latvia and Soviet Union",
    "The Riga attacker became world champion in 1960. His knight offer in game six created a practical problem that outlasted the immediate attack.",
  ],
  "Viswanathan Anand": [
    "Born 1969",
    "India",
    "India\u2019s first grandmaster and a multiple world champion, Anand had a reputation for speed. Watch the timing of his kingside attack in Chennai.",
  ],
  "Magnus Carlsen": [
    "Born 1990",
    "Norway",
    "Carlsen won the world title in Chennai in 2013. His queenside counterplay in game nine illustrates his willingness to leave threats on the board.",
  ],
  "Alexander Alekhine": [
    "1892\u20131946",
    "Russia and France",
    "Alekhine won the world title in 1927. His game at Hastings shows how a combination can continue long after the first promotion.",
  ],
};
const normalize = (e) =>
    e
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase(),
  slugify = (e) => normalize(e).replace(/[^a-z0-9]+/g, "-"),
  gamePath = (e) => "/games/" + e.slug + "/",
  topics = [...new Set(stories.flatMap((e) => e.tags))],
  playerNames = Object.keys(players),
  playerPath = (e) => "/players/" + slugify(e) + "/",
  topicPath = (e) => "/collections/" + slugify(e) + "/",
  gameTitle = (e) => e.white + " vs. " + e.black,
  preference = (e: string, a?: unknown) => {
    try {
      return (
        a !== void 0 && localStorage.setItem("qf:" + e, JSON.stringify(a)),
        JSON.parse(localStorage.getItem("qf:" + e) || "null")
      );
    } catch {
      return null;
    }
  };
function usePreference<T>(key: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(initial);
  useEffect(() => setValue(preference(key) ?? initial), [key]);
  return [
    value,
    (next) => {
      preference(key, next);
      setValue(next);
    },
  ];
}
const track = (event: string, game: Story) => log(event, game.slug),
  positionAt = (e, a) => new Chess(e.frames[a]);
function Thumbnail({ g }) {
  return (
    <img
      className="mini"
      src={"/images/" + g.slug + ".webp"}
      loading="lazy"
      alt=""
    />
  );
}
const boardColors = {
  darkSquareStyle: { backgroundColor: "#568f80" },
  lightSquareStyle: { backgroundColor: "#f0e8d4" },
};
function GameList({ list, challenge = false, compact = false }) {
  return (
    <div className={compact ? "compact" : "cards"}>
      {list.map((game) => (
        <a
          key={game.slug}
          href={gamePath(game) + (challenge ? "?mode=challenge" : "")}
        >
          <Thumbnail g={game} />
          <div>
            <small>
              {game.place}
              {" \xB7 "}
              {game.year}
            </small>
            <h3>{game.title}</h3>
            <span>{gameTitle(game)}</span>
            <p>
              {challenge
                ? game.question
                : game.tags[0] + " \xB7 " + game.plies + " plies"}
            </p>
          </div>
        </a>
      ))}
    </div>
  );
}
function similarGames(e) {
  let a = (t) =>
    t.tags.filter((l) => e.tags.includes(l)).length * 4 +
    [t.white, t.black].filter((l) => [e.white, e.black].includes(l)).length *
      3 +
    +(e.opening === t.opening) * 2 +
    +(Math.abs(e.year - t.year) < 15);
  return stories
    .filter((t) => t.slug !== e.slug)
    .sort((t, l) => a(l) - a(t))
    .slice(0, 3);
}
function Viewer({
  g: game,
  home: home = false,
  daily: daily = false,
  day: day = 0,
}) {
  const direct =
    typeof location !== "undefined" &&
    !home &&
    !daily &&
    new URLSearchParams(location.search).get("mode") === "challenge";
  let [ply, setPly] = useState(home ? 19 : daily || direct ? game.at : 0),
    [mode, setMode] = useState(daily || direct ? "Challenge" : "Guided"),
    [variation, setVariation] = useState([]),
    [selected, setSelected] = useState(""),
    [flipped, setFlipped] = useState(false),
    [playing, setPlaying] = useState(false),
    [speed, setSpeed] = usePreference("speed", 1300),
    [coords, setCoords] = usePreference("coords", true),
    [sound, setSound] = usePreference("sound", false),
    [pause, setPause] = usePreference("pause", true),
    [hint, setHint] = useState(0),
    [notice, setNotice] = useState(""),
    [outcome, setOutcome] = useState(""),
    [promotion, setPromotion] = useState(null),
    [marks, setMarks] = useState([]),
    [drawing, setDrawing] = useState(false),
    [focus, setFocus] = useState(false),
    [saved, setSaved] = usePreference("saved", []),
    [ready, setReady] = useState(false),
    [days, setDays] = usePreference<
      Record<string, { clean: boolean; hint: number }>
    >("days", {}),
    [shared, setShared] = useState(""),
    [missed, setMissed] = useState(false),
    movesRef = useRef(null),
    progressKey = "ply:" + game.slug,
    challenge = mode === "Challenge",
    explore = mode === "Explore",
    board = React.useMemo(() => {
      const position = positionAt(game, ply);
      for (const move of variation) position.move(move);
      return position;
    }, [game, ply, variation]);
  const audio = useRef<AudioContext>(null);
  useEffect(
    () => () => {
      void audio.current?.close();
    },
    [],
  );
  let side = board.turn() === "w" ? "White" : "Black",
    lastMove = variation.length ? variation.at(-1) : game.uci[ply - 1],
    notes = Object.keys(game.notes).map(Number),
    answer = game.uci[game.at],
    styles = {},
    fromSquare = (move) => move.slice(0, 2),
    toSquare = (move) => move.slice(2, 4);
  function clearTransient() {
    (setDrawing(false),
      setPlaying(false),
      setSelected(""),
      setPromotion(null),
      setMarks([]),
      setVariation([]),
      setNotice(""),
      setOutcome(""),
      setHint(0),
      setMissed(false));
  }
  function navigate(targetPly, nextMode = mode) {
    (clearTransient(),
      setPly(Math.max(0, Math.min(targetPly, game.moves.length))),
      setMode(nextMode),
      nextMode === "Challenge" && track("challenge_started", game),
      targetPly === game.moves.length && track("full_replay", game));
  }
  useEffect(() => {
    let params = new URLSearchParams(location.search);
    if (!home && !daily) {
      let restoredPly = Number(
        params.get("ply") ?? preference(progressKey) ?? 0,
      );
      (navigate(
        params.get("mode") === "challenge"
          ? game.at
          : Number.isInteger(restoredPly)
            ? restoredPly
            : 0,
        params.get("mode") === "challenge" ? "Challenge" : "Guided",
      ),
        preference(
          "recent",
          [
            game.slug,
            ...(preference("recent") || []).filter(
              (slug) => slug !== game.slug,
            ),
          ].slice(0, 8),
        ),
        track("game_opened", game),
        params.has("utm_source") && track("video_referral", game));
    }
    setReady(true);
  }, []);
  useEffect(() => {
    (ready && !home && !daily && !challenge && preference(progressKey, ply),
      syncScore(movesRef.current));
  }, [ply, ready, mode]);
  function step(delta) {
    if (!challenge) {
      if (explore) {
        if (delta > 0) return;
        setMarks([]);
        setPromotion(null);
        (setVariation(variation.slice(0, -1)), setSelected(""));
        return;
      }
      navigate(ply + delta);
    }
  }
  useEffect(() => {
    function handleKey(event) {
      /INPUT|SELECT|TEXTAREA/.test(event.target.tagName) ||
        (event.key === "Escape" && setFocus(false),
        event.key === "ArrowLeft" && step(-1),
        event.key === "ArrowRight" && step(1));
    }
    return (
      window.addEventListener("keydown", handleKey),
      () => window.removeEventListener("keydown", handleKey)
    );
  }, [game, ply, mode, variation]);
  useEffect(() => {
    if (!playing) return;
    let timer = setTimeout(() => {
      if (ply >= game.moves.length) {
        setPlaying(false);
        return;
      }
      if (pause && ply + 1 === game.at && !home) {
        navigate(game.at, "Challenge");
        return;
      }
      setSelected("");
      setMarks([]);
      setPromotion(null);
      (setPly(ply + 1),
        ply + 1 === game.moves.length &&
          (setPlaying(false), track("full_replay", game)));
    }, speed);
    return () => clearTimeout(timer);
  }, [playing, ply, speed, pause]);
  function finish(result, move) {
    if (result !== "Revealed") track("challenge_solved", game);
    (new Chess(game.frames[game.at]).move(move),
      setVariation([move]),
      setOutcome(result),
      setNotice(""));
    let record = {
      outcome: result,
      hint: hint,
      clean: !missed && !hint && result !== "Revealed",
    };
    (preference("result:" + game.slug) ||
      preference("result:" + game.slug, record),
      daily && !days[day] && setDays({ ...days, [day]: record }),
      track(daily ? "daily_completed" : "challenge_completed", game));
  }
  function attempt(from, to, promotionPiece?: string) {
    if (outcome || !from || !to) return false;
    let legalMove = board
      .moves({ square: from, verbose: true })
      .find((candidate) => candidate.to === to);
    if (!legalMove) return false;
    if (legalMove.promotion && !promotionPiece)
      return (setPromotion([from, to]), false);
    let uci = from + to + (promotionPiece || "");
    if (
      (setPromotion(null),
      setSelected(""),
      setPlaying(false),
      sound && window.AudioContext)
    ) {
      const context = (audio.current ??= new AudioContext()),
        oscillator = context.createOscillator(),
        gain = context.createGain();
      (oscillator.connect(gain),
        gain.connect(context.destination),
        (gain.gain.value = 0.05),
        oscillator.start(),
        oscillator.stop(context.currentTime + 0.06));
    }
    if (challenge) {
      track("challenge_attempted", game);
      let trial = positionAt(game, ply);
      (trial.move(uci),
        uci === answer || trial.isCheckmate()
          ? finish(uci === answer ? "Solved" : "Also mate", uci)
          : (setMissed(true),
            setNotice(
              game.mate
                ? "No mate yet. Try another move."
                : "A legal alternative. It wasn\u2019t the move played. Try again.",
            )));
    } else
      !explore && uci === game.uci[ply]
        ? navigate(ply + 1)
        : (setMode("Explore"), setVariation([...variation, uci]));
    return true;
  }
  function selectSquare(square) {
    if (drawing) {
      setMarks(
        marks.includes(square)
          ? marks.filter((marked) => marked !== square)
          : [...marks, square],
      );
      return;
    }
    (selected && attempt(selected, square)) ||
      setSelected(
        selected !== square && board.get(square)?.color === board.turn()
          ? square
          : "",
      );
  }
  if (lastMove)
    for (let square of [fromSquare(lastMove), toSquare(lastMove)])
      styles[square] = { backgroundColor: "#c9b764" };
  if (selected) {
    styles[selected] = { backgroundColor: "#d8b561" };
    for (let move of board.moves({
      square: selected as import("chess.js").Square,
      verbose: true,
    }))
      styles[move.to] = {
        backgroundImage: "radial-gradient(#182b2888 23%,transparent 25%)",
        boxShadow: board.get(move.to) ? "inset 0 0 0 5px #223d3699" : "",
      };
  }
  if (board.inCheck())
    for (let piece of board.board().flat())
      piece?.type === "k" &&
        piece.color === board.turn() &&
        (styles[piece.square] = { backgroundColor: "#df8261" });
  for (let square of marks)
    styles[square] = { boxShadow: "inset 0 0 0 5px #de8045" };
  challenge &&
    hint &&
    !outcome &&
    (styles[fromSquare(answer)] = { boxShadow: "inset 0 0 0 5px #ffcd55" });
  let arrows =
    !challenge && mode === "Guided" && game.notes[ply] && lastMove
      ? [
          {
            startSquare: fromSquare(lastMove),
            endSquare: toSquare(lastMove),
            color: "#bd7625",
          },
        ]
      : [];
  game.slug === "reti-tartakower-1910" &&
    ply === 19 &&
    mode === "Guided" &&
    (arrows = ["d1", "g5"].map((square) => ({
      startSquare: square,
      endSquare: "d8",
      color: "#bf7124",
    })));
  async function share(text) {
    try {
      (await navigator.clipboard.writeText(text), setShared("Copied"));
    } catch {
      prompt("Copy this text", text);
    }
  }
  let explanation =
      game.notes[ply] ||
      (ply
        ? ply === game.moves.length
          ? "Final recorded position \xB7 " + game.result
          : ""
        : game.intro),
    streak = 0;
  for (; days[day - streak - (days[day] ? 0 : 1)];) streak++;
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const root = container.current;
    function labelPieces() {
      root
        ?.querySelectorAll<HTMLElement>('[role="button"]')
        .forEach((control) => {
          const cell =
            control.closest<HTMLElement>("[data-square]")?.dataset.square;
          const piece =
            control.querySelector<HTMLElement>("[data-piece]")?.dataset.piece;
          const names = {
            P: "pawn",
            K: "king",
            Q: "queen",
            B: "bishop",
            R: "rook",
            N: "knight",
          };
          if (cell && piece)
            control.setAttribute(
              "aria-label",
              (piece[0] === "w" ? "White " : "Black ") +
                names[piece[1]] +
                " on " +
                cell,
            );
        });
    }
    labelPieces();
    const observer = new MutationObserver(labelPieces);
    if (root)
      observer.observe(root, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["data-piece"],
      });
    return () => observer.disconnect();
  }, []);
  return (
    <section
      data-puzzle={challenge && !outcome ? "active" : undefined}
      className={"viewer " + (focus ? "focus" : "") + (home ? " hero" : "")}
    >
      <div className={"left"}>
        <div className={"line"}>
          <b>
            {board.isCheckmate()
              ? "Checkmate"
              : board.isStalemate()
                ? "Stalemate"
                : side + " to move"}
          </b>
          <span>
            {explore
              ? "Variation"
              : challenge
                ? outcome || "Find the move"
                : ply
                  ? Math.ceil(ply / 2) +
                    (ply % 2 ? ". " : "\u2026 ") +
                    game.moves[ply - 1]
                  : "Starting position"}
          </span>
        </div>
        <div className={"board"} ref={container}>
          <Chessboard
            options={{
              ...boardColors,
              id: home ? "featured" : daily ? "today" : "viewer",
              position: board.fen(),
              showNotation: coords,
              boardOrientation: flipped ? "black" : "white",
              squareStyles: styles,
              arrows: arrows,
              allowAutoScroll: false,
              allowDragging: !outcome && !drawing,
              canDragPiece: ({ piece: piece }) =>
                piece.pieceType[0] === board.turn(),
              animationDurationInMs: 170,
              showAnimations:
                typeof window < "u" &&
                !matchMedia("(prefers-reduced-motion:reduce)").matches,
              onPieceDrag: ({ square: square }) => setSelected(square),
              onPieceDrop: ({ sourceSquare: square, targetSquare: target }) =>
                attempt(square, target),
              onSquareClick: ({ square: square }) => selectSquare(square),
            }}
          />
          {promotion && (
            <div className={"promote"}>
              {["q", "r", "b", "n"].map((piece, index) => (
                <button
                  key={piece}
                  onClick={() => attempt(promotion[0], promotion[1], piece)}
                >
                  {["Queen", "Rook", "Bishop", "Knight"][index]}
                </button>
              ))}
              <button onClick={() => setPromotion(null)}>{"Cancel"}</button>
            </div>
          )}
        </div>
        <div className={"controls"}>
          {!challenge && !explore && (
            <React.Fragment>
              {(
                [
                  [ChevronsLeft, "Start", () => navigate(0)],
                  [ChevronLeft, "Previous", () => step(-1)],
                  [
                    playing ? Pause : Play,
                    playing ? "Pause" : "Play",
                    () => {
                      (ply === game.moves.length && setPly(0),
                        setPlaying(!playing));
                    },
                  ],
                  [ChevronRight, "Next", () => step(1)],
                  [ChevronsRight, "End", () => navigate(game.moves.length)],
                ] as const
              ).map(([Icon, label, action]) => (
                <button
                  key={label}
                  title={label}
                  aria-label={label}
                  onClick={action}
                >
                  <Icon />
                </button>
              ))}
            </React.Fragment>
          )}
          {explore && (
            <React.Fragment>
              <button onClick={() => step(-1)} disabled={!variation.length}>
                {"Undo"}
              </button>
              <button onClick={() => navigate(ply, "Replay")}>
                {"Return to game"}
              </button>
            </React.Fragment>
          )}
          {challenge && (
            <button onClick={() => navigate(game.at, "Challenge")}>
              {"Reset"}
            </button>
          )}
          <button
            aria-label={"Flip"}
            title={"Flip"}
            onClick={() => setFlipped(!flipped)}
          >
            <FlipVertical2 />
          </button>
          <button
            title={"Focus"}
            aria-label={"Focus"}
            onClick={() => setFocus(!focus)}
          >
            <Maximize />
          </button>
        </div>
      </div>
      <article>
        {home && (
          <React.Fragment>
            <small>{"Réti vs. Tartakower · Vienna, 1910"}</small>
            <h1>
              Chess history <em>you can play.</em>
            </h1>
            <p>
              {ply === 19
                ? "Two pieces attack the bishop. Neither can take it. Step back and find the move that made this possible."
                : explanation ||
                  "Play a move on the board or use the arrows to follow the game."}
            </p>
            <div className={"actions"}>
              <a className="cta" href={gamePath(game) + "?mode=challenge"}>
                Find the move <ArrowRight />
              </a>
              <a className="outline" href="/games/">
                Explore games
              </a>
              <a href={gamePath(game) + "?ply=0"}>Replay</a>
            </div>
          </React.Fragment>
        )}
        {!home && !daily && (
          <div className={"tabs"}>
            {["Guided", "Replay", "Challenge", "Explore"].map((option) => (
              <button
                className={mode === option ? "on" : ""}
                key={option}
                onClick={() =>
                  navigate(option === "Challenge" ? game.at : ply, option)
                }
              >
                {option}
              </button>
            ))}
          </div>
        )}
        {challenge ? (
          <React.Fragment>
            <small>
              {game.mate ? "Mate in one" : "Historical move"}
              {" \xB7 "}
              {game.level}
            </small>
            <h2>{outcome || game.question}</h2>
            {outcome ? (
              <React.Fragment>
                <p>
                  {gameTitle(game)}
                  {" \xB7 "}
                  {game.year}
                </p>
                <h3>
                  {outcome === "Also mate"
                    ? board.history().at(-1) + " \xB7 Played in the game: "
                    : ""}
                  {game.moves[game.at]}
                </h3>
                <p>{game.notes[game.at + 1]}</p>
                <div className={"actions"}>
                  <a
                    className={"cta"}
                    href={gamePath(game) + "?ply=" + (game.at + 1)}
                  >
                    {"Continue game"}
                  </a>
                  <a href={gamePath(similarGames(game)[0]) + "?mode=challenge"}>
                    {"Similar puzzle"}
                  </a>
                  <a href={gamePath(game) + "?ply=0"}>{"Replay from start"}</a>
                  <a href="/chess-dna/">Find your historical twin</a>
                  {playerNames
                    .filter((player) =>
                      [game.white, game.black].includes(player),
                    )
                    .map((player) => (
                      <a key={player} href={playerPath(player)}>
                        {player}
                      </a>
                    ))}
                </div>
              </React.Fragment>
            ) : (
              <React.Fragment>
                <p aria-live={"polite"}>
                  {notice ||
                    (hint === 2
                      ? "The recorded move lands on " + toSquare(answer) + "."
                      : hint
                        ? "Look at " + fromSquare(answer) + "."
                        : game.mate
                          ? "Find any checkmate."
                          : "Predict the recorded move. Other moves may also work.")}
                </p>
                <div className={"actions"}>
                  <button
                    className={"cta"}
                    disabled={hint === 2}
                    onClick={() => {
                      (setHint(hint + 1), track("hint", game));
                    }}
                  >
                    {"Hint "}
                    {hint}
                    {"/2"}
                  </button>
                  <button onClick={() => finish("Revealed", answer)}>
                    {"Reveal"}
                  </button>
                </div>
              </React.Fragment>
            )}
            {daily && (
              <p>
                {Object.keys(days).length}
                {" finished \xB7 "}
                {streak}
                {" day streak \xB7"}{" "}
                {Object.values(days).filter((result) => result.clean).length}
                {" unaided \xB7"}{" "}
                {Object.values(days).filter((result) => result.hint).length}
                {" hinted"}
              </p>
            )}
          </React.Fragment>
        ) : explore ? (
          <React.Fragment>
            <h3>{"Explore a variation"}</h3>
            <p>
              {board.history().join(" ") ||
                "Drag a piece or select two squares."}
            </p>
          </React.Fragment>
        ) : (
          !home && (
            <React.Fragment>
              <small>
                {game.opening}
                {" \xB7 "}
                {game.eco}
              </small>
              <h2>{ply ? "Move " + Math.ceil(ply / 2) : game.title}</h2>
              <p>
                {explanation ||
                  "Follow the score or jump to the next annotated position."}
              </p>
              {mode === "Guided" && (
                <div className={"actions"}>
                  <button
                    onClick={() =>
                      navigate(
                        [...notes].reverse().find((notePly) => notePly < ply) ||
                          0,
                      )
                    }
                  >
                    {"Earlier"}
                  </button>
                  <button
                    className={"cta"}
                    onClick={() =>
                      navigate(
                        notes.find((notePly) => notePly > ply) ||
                          game.moves.length,
                      )
                    }
                  >
                    {"Next moment "}
                    <ArrowRight />
                  </button>
                </div>
              )}
              <details open={mode === "Replay"}>
                <summary>
                  {"Move list \xB7 "}
                  {ply}
                  {" / "}
                  {game.moves.length}
                </summary>
                <div ref={movesRef} className={"score"}>
                  {game.moves.map((move, index) => (
                    <button
                      className={ply === index + 1 ? "current" : ""}
                      key={index}
                      onClick={() => navigate(index + 1)}
                    >
                      {index % 2 ? "" : index / 2 + 1 + ". "}
                      {move}
                      {game.notes[index + 1] ? " \u2022" : ""}
                    </button>
                  ))}
                </div>
              </details>
            </React.Fragment>
          )
        )}
        {!daily && (
          <div className={"actions utility"}>
            <button
              onClick={() => {
                let isSaved = saved.includes(game.slug);
                (setSaved(
                  isSaved
                    ? saved.filter((slug) => slug !== game.slug)
                    : [game.slug, ...saved],
                ),
                  isSaved || track("bookmark", game));
              }}
            >
              <Bookmark />
              {saved.includes(game.slug) ? "Saved" : "Save"}
            </button>
            <button
              onClick={() =>
                share(
                  location.origin +
                    gamePath(game) +
                    (challenge ? "?mode=challenge" : "?ply=" + ply),
                )
              }
            >
              <Share2 />
              {"Share"}
            </button>
            <span>{shared}</span>
          </div>
        )}
        {ready && !home && !daily && !challenge && !explore && (
          <React.Suspense>
            <Engine
              key={game.slug}
              frames={game.frames.map((f) =>
                f.split(" ").slice(0, 4).join(" "),
              )}
              ply={ply}
              games={[game]}
            />
          </React.Suspense>
        )}
        <details>
          <summary>{"Board tools"}</summary>
          <div className={"actions"}>
            <button onClick={() => setCoords(!coords)}>
              {"Coordinates "}
              {coords ? "on" : "off"}
            </button>
            <button onClick={() => setSound(!sound)}>
              {"Sound "}
              {sound ? "on" : "off"}
            </button>
            <button
              onClick={() => {
                (setDrawing(!drawing), setMarks([]));
              }}
            >
              {drawing ? "Clear marks" : "Mark squares"}
            </button>
            <button onClick={() => share(board.fen())}>{"Copy FEN"}</button>
            {!challenge && (
              <React.Fragment>
                <a download={true} href={"/pgn/" + game.slug + ".pgn"}>
                  {"PGN"}
                </a>
                <select
                  aria-label={"Playback speed"}
                  value={speed}
                  onChange={(event) => setSpeed(+event.target.value)}
                >
                  <option value={650}>{"Fast"}</option>
                  <option value={1300}>{"Normal"}</option>
                  <option value={2400}>{"Slow"}</option>
                </select>
                <button onClick={() => setPause(!pause)}>
                  {"Auto challenge "}
                  {pause ? "on" : "off"}
                </button>
              </React.Fragment>
            )}
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              let input = event.currentTarget.elements[0] as HTMLInputElement;
              ((!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(input.value) ||
                !attempt(
                  input.value.slice(0, 2),
                  input.value.slice(2, 4),
                  input.value[4],
                )) &&
                setShared("Check move"),
                (input.value = ""));
            }}
          >
            <input
              placeholder={"Keyboard move e2e4"}
              aria-label={"Coordinate move"}
            />
            <button>{"Move"}</button>
          </form>
        </details>
      </article>
    </section>
  );
}
const featured = stories[0],
  pageTitles = {
    "/": "Chess history, one move at a time.",
    "/games/": "Game archive",
    "/players/": "Players",
    "/collections/": "Collections",
    "/challenges/": "Find the move",
    "/daily/": "Daily challenge",
    "/bookmarks/": "Bookmarks",
    "/about/": "About Quiet File",
    "/play/": "Quiet File Chess",
    "/404/": "Page not found",
  },
  titles = {
    ...pageTitles,
    ...Object.fromEntries([
      ...stories.map((e) => [gamePath(e), gameTitle(e) + " \xB7 " + e.year]),
      ...topics.map((e) => [topicPath(e), e]),
      ...playerNames.map((e) => [playerPath(e), e]),
    ]),
  };
function Archive({ challenge }) {
  let [query, setQuery] = useState(""),
    [filters, setFilters] = useState({}),
    [compact, setCompact] = usePreference("compact", false);
  useEffect(
    () => setQuery(new URLSearchParams(location.search).get("q") || ""),
    [],
  );
  let facets = {
      Player: (game) => [game.white, game.black],
      Era: (game) => [
        Math.floor(game.year / 25) * 25 +
          "\u2013" +
          (Math.floor(game.year / 25) * 25 + 24),
      ],
      Theme: (game) => game.tags,
      Opening: (game) => [game.opening],
      Result: (game) => [game.result],
      Length: (game) => [game.plies <= 50 ? "\u226425 moves" : ">25 moves"],
      Difficulty: (game) => [game.level],
    },
    filtered = stories.filter(
      (game) =>
        normalize(
          [
            gameTitle(game),
            game.year,
            game.event,
            game.place,
            game.title,
            game.opening,
            game.tags,
            game.eco,
            game.alias,
          ].join(" "),
        ).includes(normalize(query)) &&
        Object.keys(filters).every(
          (facet) =>
            !filters[facet] || facets[facet](game).includes(filters[facet]),
        ),
    );
  return (
    <React.Fragment>
      <input
        className={"search"}
        type={"search"}
        placeholder={"Search names, openings, years or events"}
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className={"actions"}>
        {Object.keys(facets).map((facet) => (
          <select
            key={facet}
            aria-label={facet}
            onChange={(option) =>
              setFilters({ ...filters, [facet]: option.target.value })
            }
          >
            <option value={""}>{facet}</option>
            {[...new Set<string>(stories.flatMap(facets[facet]))]
              .sort()
              .map((option) => (
                <option key={option}>{option}</option>
              ))}
          </select>
        ))}
        <button onClick={() => setCompact(!compact)}>
          {compact ? "Grid" : "List"}
        </button>
      </div>
      <h3>
        {filtered.length}
        {" games"}
      </h3>
      <GameList list={filtered} challenge={challenge} compact={compact} />
    </React.Fragment>
  );
}
function Players({ items: e = playerNames }) {
  return (
    <div className={"grid"}>
      {e.map((a) => (
        <a key={a} href={playerPath(a)}>
          <small>{players[a][0]}</small>
          <h3>{a}</h3>
          <span>{players[a][1]}</span>
        </a>
      ))}
    </div>
  );
}
function Topics() {
  return (
    <div className={"grid"}>
      {topics.map((e) => (
        <a key={e} href={topicPath(e)}>
          {e}
          <ArrowRight />
        </a>
      ))}
    </div>
  );
}
export function Publication({ path, initialGame = null }) {
  let [menuOpen, setMenuOpen] = useState(false),
    [saved] = usePreference("saved", []),
    [recent] = usePreference("recent", []),
    [day, setDay] = useState(0),
    [playerQuery, setPlayerQuery] = useState("");
  useEffect(() => {
    setDay(Math.floor(Date.now() / 864e5));
    if (path.startsWith("/players/")) log("player_viewed", path.split("/")[2]);
  }, []);
  let story = stories.find((c) => gamePath(c) === path),
    topic = topics.find((c) => topicPath(c) === path),
    player = playerNames.find((c) => playerPath(c) === path),
    isHome = path === "/",
    isPlay = path === "/play/",
    dailyGame = stories[day % stories.length],
    playerGames = stories.filter((c) => [c.white, c.black].includes(player)),
    opponents = playerNames.filter(
      (c) =>
        c !== player && playerGames.some((b) => [b.white, b.black].includes(c)),
    ),
    dailyViewer = (
      <React.Fragment>
        {day > 0 && (
          <StoryViewer
            key={dailyGame.slug}
            g={dailyGame}
            daily={true}
            day={day}
          />
        )}
      </React.Fragment>
    );
  return (
    <React.Fragment>
      <header>
        <a className={"brand"} href={"/"}>
          <img src="/icon.svg" alt="" />
          {"Quiet File"}
        </a>
        <nav className={menuOpen ? "open" : ""}>
          <a href="/">Home</a>
          <a href="/games/">Games</a>
          <a href={"/players/"}>{"Players"}</a>
          <a href={"/collections/"}>{"Collections"}</a>
          <a href={"/challenges/"}>{"Challenges"}</a>
          <a href="/daily/">Daily</a>
          <a href="/for-you/">For You</a>
          <a href="/profile/">My Profile</a>
        </nav>
        <div>
          <a aria-label={"Search"} href={"/games/"}>
            <Search />
          </a>
          <a aria-label={"Bookmarks"} href={"/bookmarks/"}>
            <Bookmark />
          </a>
          <button
            className={"menu"}
            aria-label={"Menu"}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <Menu />
          </button>
        </div>
      </header>
      <main>
        {titles[path] && !isHome && !story && <h1>{titles[path]}</h1>}
        {((typeof document !== "undefined" && document.body.dataset.study) ||
          ["/games/", "/collections/", "/about/"].includes(path)) && <Study />}
        {isHome && (
          <React.Fragment>
            <Viewer g={initialGame} home={true} />
            <Study />
            <h2>Featured games</h2>
            <GameList list={stories.slice(1, 4)} />
            {recent.length > 0 && (
              <React.Fragment>
                <h2>{"Continue exploring"}</h2>
                <GameList
                  list={stories
                    .filter((c) => recent.includes(c.slug))
                    .slice(0, 3)}
                  compact={true}
                />
              </React.Fragment>
            )}
            <h2>{"Explore by theme"}</h2>
            <Topics />
            <h2>{"Daily challenge"}</h2>
            {dailyViewer}
            <h2>From the channel</h2>
            <a href="/play/">Recent positions →</a> ·{" "}
            <a href="/library/">Historical timeline →</a>
            <h2>Players</h2>
            <Players items={playerNames.slice(0, 6)} />
          </React.Fragment>
        )}
        {story && (
          <React.Fragment>
            <div className={"heading"}>
              <small>
                {story.place}
                {" \xB7 "}
                {story.year}
                {"\u3000 /\u3000 "}
                {story.event}
              </small>
              <h1>{gameTitle(story)}</h1>
            </div>
            {initialGame ? (
              <Viewer g={initialGame} />
            ) : (
              <StoryViewer key={story.slug} g={story} />
            )}
            <section className={"story"}>
              <small>
                {story.opening}
                {" \xB7 "}
                {story.result}
              </small>
              <h2>{story.title}</h2>
              <p>{story.intro}</p>
              <div className={"actions"}>
                {playerNames
                  .filter((c) => [story.white, story.black].includes(c))
                  .map((c) => (
                    <a key={c} href={playerPath(c)}>
                      {c}
                    </a>
                  ))}
                <a href={story.source}>{"Score source \u2197"}</a>
                {story.video && <a href={story.video}>{"Watch clip"}</a>}
              </div>
            </section>
            <h2>{"Related games"}</h2>
            <GameList list={similarGames(story)} />
          </React.Fragment>
        )}
        {(path === "/games/" || path === "/challenges/") && (
          <Archive challenge={path === "/challenges/"} />
        )}
        {path === "/daily/" && (
          <React.Fragment>
            {dailyViewer}
            <h2>{"Previous positions"}</h2>
            {day > 0 && (
              <GameList
                challenge={true}
                list={[1, 2, 3].map((c) => stories[(day - c) % stories.length])}
              />
            )}
          </React.Fragment>
        )}
        {path === "/collections/" && <Topics />}
        {topic && (
          <GameList list={stories.filter((c) => c.tags.includes(topic))} />
        )}
        {path === "/players/" && (
          <React.Fragment>
            <input
              placeholder={"Search players"}
              onChange={(c) => setPlayerQuery(c.target.value)}
            />
            <Players
              items={playerNames.filter((c) =>
                normalize(c).includes(normalize(playerQuery)),
              )}
            />
          </React.Fragment>
        )}
        {player && (
          <React.Fragment>
            <small>
              {players[player][0]}
              {" \xB7 "}
              {players[player][1]}
            </small>
            <p>{players[player][2]}</p>
            <a
              href={
                "https://en.wikipedia.org/wiki/" +
                (player === "Bobby Fischer"
                  ? "Bobby_Fischer"
                  : player.replaceAll(" ", "_"))
              }
            >
              {"Biography \u2197"}
            </a>
            <h2>{"In the archive"}</h2>
            <p>
              {[...new Set(playerGames.map((c) => c.opening))].join(" \xB7 ")}
            </p>
            <div className={"actions"}>
              {[...new Set(playerGames.flatMap((c) => c.tags))].map((c) => (
                <a key={c} href={topicPath(c)}>
                  {c}
                  {" \u2197"}
                </a>
              ))}
            </div>
            <GameList list={playerGames} />
            {opponents.length > 0 && (
              <React.Fragment>
                <h2>{"Across the board"}</h2>
                <Players items={opponents} />
              </React.Fragment>
            )}
          </React.Fragment>
        )}
        {isPlay && (
          <React.Fragment>
            <p>Discover chess history through the games you play.</p>
            <div className={"bio"}>
              <a href={gamePath(featured) + "?mode=challenge"}>
                {"Solve R\xE9ti\u2019s combination \u2192"}
              </a>
              <a href={gamePath(featured)}>{"Replay Vienna 1910 \u2192"}</a>
              <a href={gamePath(stories[1]) + "?mode=challenge"}>
                {"Try Morphy\u2019s Opera Game \u2192"}
              </a>
              {stories
                .filter((c) => c.video)
                .map((c) => (
                  <a key={c.slug} href={gamePath(c) + "?mode=challenge"}>
                    {c.title}
                    {" \u2192"}
                  </a>
                ))}
              <a href={"/daily/"}>{"Today\u2019s challenge \u2192"}</a>
              <a href="/chess-dna/">Find your historical twin →</a>
              <a href="/profile/">Analyze my games →</a>
              <a href="/library/">Browse all scores →</a>
            </div>
          </React.Fragment>
        )}
        {path === "/bookmarks/" &&
          (saved.length ? (
            <GameList list={stories.filter((c) => saved.includes(c.slug))} />
          ) : (
            <p>{"Use Save on a game to keep it here on this device."}</p>
          ))}
        {path === "/about/" && (
          <React.Fragment>
            <p>
              {
                "Quiet File is the companion archive to Quiet File Chess. Follow a recorded game, stop at an annotated position, or play a different line. The archive uses historical scores and original notes. A player\u2019s choice is not necessarily the engine\u2019s first choice."
              }
            </p>
            <p>
              {
                "Bookmarks, daily results and viewing history stay in this browser. No account or tracking cookies are required."
              }
            </p>
            <button
              onClick={async () => {
                confirm("Erase Quiet File data on this device?") &&
                  (await storage("delete"),
                  Object.keys(localStorage)
                    .filter((c) => /^(qf|study):/.test(c))
                    .forEach((c) => localStorage.removeItem(c)),
                  location.reload());
              }}
            >
              {"Clear local data"}
            </button>{" "}
            <a href={"/pieces.txt"}>{"Piece credits"}</a>
          </React.Fragment>
        )}
        {path === "/404/" && <a href={"/"}>{"Return to the archive"}</a>}
      </main>
      <footer>
        <a href={"/"}>{"Quiet File Chess"}</a>
        <a href={"/play/"}>{"From the channel"}</a>
        <a href={"/about/"}>{"About & privacy"}</a>
      </footer>
    </React.Fragment>
  );
}

function syncScore(list: HTMLElement | null) {
  const active = list?.querySelector<HTMLElement>(".current");
  if (!active) return;
  const top =
    active.getBoundingClientRect().top - list.getBoundingClientRect().top;
  if (top < 0 || top + active.offsetHeight > list.clientHeight)
    list.scrollTop += top - list.clientHeight / 2;
}
