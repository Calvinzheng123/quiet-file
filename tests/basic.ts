import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { parse, features, structure } from "../src/features.ts";
import { chessCom } from "../src/api.ts";
import { Chess } from "chess.js";
const pgn = fs.readFileSync("pgn/reti-tartakower-1910.pgn", "utf8");
test("Réti double check and side", () => {
  const b = parse(pgn),
    g = features(b, "Richard Réti");
  assert.equal(g.double, 1);
  assert.equal(g.direction, "O-O-O");
  assert.equal(g.opening, "Caro-Kann Defense");
  assert.equal(features(b, "Savielly Tartakower").result, "L");
  assert.throws(() => parse("1. e4 *"));
  assert.throws(() => parse("1. e5 1-0"));
});
test("pawn structure", () => {
  let x = structure(new Chess("4k3/8/8/8/P7/P7/3P4/4K3 w - - 0 1"), "w");
  assert.equal(x.islands, 2);
  assert.equal(x.doubled, 1);
  assert.equal(x.passed, 3);
});
test("mock public API", async (t) => {
  let signal = new AbortController().signal,
    o = { name: "test", speed: "", rated: false, limit: 25 },
    run = (cache = {}) => chessCom(o, signal, () => {}, cache);
  await assert.rejects(chessCom({ ...o, name: "../" }, signal, () => {}));
  let queue = [],
    mock = t.mock.method(globalThis, "fetch", async () => {
      const r = queue.shift();
      if (r instanceof Error) throw r;
      return r instanceof Response ? r : Response.json(r);
    });
  for (let x of [
    new Response("", { status: 404 }),
    {},
    new Response("", { status: 429, headers: { "Retry-After": "60" } }),
  ]) {
    queue = [x];
    await assert.rejects(run());
  }
  let base = "https://api.chess.com/pub/player/test/games/",
    head = [
      { username: "test" },
      {},
      { archives: [base + "2023/01", base + "2024/01"] },
    ];
  let g = {
    end_time: 1,
    rules: "chess",
    url: "a",
    time_class: "rapid",
    rated: true,
    pgn,
  };
  queue = [...head, { games: [g, g, { rules: "960" }] }, { games: [] }];
  let x = await run();
  assert.equal(x.rows.length, 1);
  queue = [...head, { games: [] }];
  assert.equal((await run(x.cache)).rows.length, 0);
  queue = [{ username: "test" }, {}, { archives: [] }];
  assert.equal((await run()).rows.length, 0);
});
test("absolute pin, attack geometry and missing clock data", () => {
  let x = structure(new Chess("k3r3/8/8/8/8/8/4B3/4K3 w - -"), "w");
  assert.equal(x.pinned, 1);
  assert.equal(
    structure(new Chess("3q1r1k/8/4N3/8/8/8/8/K7 w - -"), "w").forkGeometry,
    1,
  );
  assert.equal(features(parse(pgn), "Richard Réti").seconds, undefined);
});
import { forcedMate } from "../src/validate.ts";
test("forced mate cannot be labeled a saving draw", () => {
  assert.deepEqual(forcedMate("7k/6pp/8/8/8/6q1/Q7/7K w - - 0 1"), {
    goal: "mate",
    moves: 2,
  });
});

test("short scores sample the position before the last ply for both colors", () => {
  const board = parse(
    '[White "One"]\n[Black "Two"]\n[Result "1-0"]\n\n1. e4 e5 2. d4 1-0',
  );
  for (const [name, color] of [
    ["One", "w"],
    ["Two", "b"],
  ] as const) {
    const expected = structure(
      new Chess(board.history({ verbose: true }).at(-1).before),
      color,
    );
    assert.equal(features(board, name).center, expected.center);
  }
});
