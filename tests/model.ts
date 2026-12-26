import test from "node:test";
import assert from "node:assert/strict";
import { rank, masters, twins, redundancy } from "../src/model.ts";
import { nearest } from "../src/search.ts";
import { frames, terminal } from "../src/replay.ts";
import catalog from "../dist/catalog.json" with { type: "json" };
import snapshots from "../dist/positions.json" with { type: "json" };
import proxy from "../proxy.mjs";
import { chessCom } from "../src/api.ts";
import { Chess } from "chess.js";
const a = catalog.slice(0, 20).map((g) => g.sides[0]);
test("gate masters and users", () => {
  assert.equal(masters(catalog).length, 36);
  assert.equal(twins(a.slice(0, 2), catalog).length, 0);
  const matches = twins(a, catalog);
  assert.equal(matches.length, 5);
  assert.ok(matches.every((x) => x.score >= 0 && x.score <= 1));
});
test("ranking with unavailable features, cold start, diversity and feedback", () => {
  let list = rank([], catalog);
  assert.equal(list.length, 6);
  assert.ok(list.every((x) => Number.isFinite(x.score)));
  assert.ok(redundancy(list[0].g, list[1].g) < 1);
  let g = rank(a, catalog)[0].g;
  assert.ok(
    !rank(a, catalog, { [g.slug]: "Already studied" }).some(
      (x) => x.g.slug === g.slug,
    ),
  );
  assert.equal(
    rank([a[0]], catalog, {}, [], 1, false, { opening: 1 })[0].g.sides[0]
      .opening,
    a[0].opening,
  );
});
test("exact transposition before structural, matching turn only", () => {
  const f = frames(["Nf3", "Nf6", "g3", "g6"]).at(-1);
  const x = frames(["g3", "g6", "Nf3", "Nf6", "Bg2"]);
  let list = nearest(f, { other: frames(["a3", "e6", "e4"]), same: x });
  assert.equal(list[0].slug, "same");
  assert.equal(list[0].exact, true);
  assert.equal(list[1].exact, false);
});
test("all historical snapshots round trip", () => {
  for (const g of catalog) assert.deepEqual(frames(g.moves), snapshots[g.slug]);
});
test("terminal boards, underpromotion, castling, en passant", () => {
  assert.equal(
    terminal(frames(["f3", "e5", "g4", "Qh4#"]).at(-1)),
    "Checkmate",
  );
  assert.equal(terminal("7k/5K2/6Q1/8/8/8/8/8 b - -"), "Draw");
  assert.equal(
    new Chess("7k/P7/8/8/8/8/8/K7 w - -").move("a8=N").promotion,
    "n",
  );
  assert.match(frames(["e4", "a6", "e5", "d5", "exd6"]).at(-1), /p2P4/);
  assert.match(
    frames(["e4", "e5", "Nf3", "Nc6", "Bc4", "Bc5", "O-O"]).at(-1),
    /RNBQ1RK1/,
  );
});
test("proxy refuses forwarding, rate limits and strips headers", async (t) => {
  let env = {
    SITE_ORIGIN: "https://example.org",
    LIMITER: { limit: async () => ({ success: true }) },
  };
  let run = (s) =>
    proxy.fetch(new Request(env.SITE_ORIGIN + "/public-chess/" + s), env);
  for (let s of [
    "../bad",
    "abc?url=x",
    "foo/games/2020/13",
    "http://other.com",
  ])
    assert.equal((await run(s)).status, 400);
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(url, "https://api.chess.com/pub/player/abc/stats");
    return Response.json({});
  });
  assert.equal((await run("abc/stats")).status, 200);
  env.LIMITER.limit = async () => ({ success: false });
  assert.equal((await run("abc")).status, 429);
});
test("network failures retry and abort", async (t) => {
  const controller = new AbortController();
  const mock = t.mock.method(globalThis, "fetch", async () => {
    throw Error("offline");
  });
  const o = { name: "sample", limit: 25, speed: "", rated: false };
  await assert.rejects(
    chessCom(o, controller.signal, () => {}),
    /connection/,
  );
  assert.equal(mock.mock.callCount(), 3);
  controller.abort();
  await assert.rejects(
    chessCom(o, controller.signal, () => {}),
    /abort/i,
  );
});
test("single color does not get a perfect novelty-only score for the absent side", () => {
  let game = catalog.find((g) => g.sides[0].opening !== a[0].opening);
  let pick = rank([a[0]], [game])[0];
  assert.equal(pick.components.opening, 0);
  assert.ok(pick.score < 1);
});
import { recommend } from "../src/model.ts";
test("seeded recommendations ignore row order and rotate with feedback", () => {
  const ids = (input, feedback = {}, recent = []) =>
    recommend([], input, feedback, [], 5, "", 9, recent).map((x) => x.g.slug);
  const list = ids(catalog);
  assert.deepEqual(ids([...catalog].reverse()), list);
  assert.ok(!ids(catalog, { [list[0]]: "Not interested" }).includes(list[0]));
  assert.notDeepEqual(ids(catalog, {}, list), list);
});

test("opening similarity gives partial credit once for family or ECO", () => {
  const g = catalog[0];
  const side = {
    ...g.sides[0],
    opening: "Sicilian Defense: Najdorf",
    eco: "B90",
  };
  const pool = [{ ...g, sides: [side, g.sides[1]] }];
  const score = (opening, eco) =>
    rank([{ ...side, opening, eco }], pool)[0].components.opening;
  assert.equal(score(side.opening, "B90"), 1);
  assert.equal(score("Sicilian Defense", "B20"), 0.5);
  assert.equal(score("Other", "B90"), 0.5);
  assert.equal(score("Other", "A00"), 0);
});
test("sparse twins have no missing or duplicate facts", () => {
  const sample = Array.from({ length: 10 }, () => ({ color: "w" }));
  assert.deepEqual(twins(sample, catalog)[0].facts, []);
  assert.equal(
    twins(
      sample.map((x) => ({ ...x, length: 12 })),
      catalog,
    )[0].facts.length,
    1,
  );
});
