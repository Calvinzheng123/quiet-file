import { test } from "node:test";
import assert from "node:assert/strict";
import { chessCom } from "../src/api.ts";
const nov = "2025/11",
  dec = "2025/12";
const row = (id: number, time_class = "rapid") => ({
  url: "game/" + id,
  rated: true,
  rules: "chess",
  time_class,
  pgn: "1. e4 1-0",
  end_time: id,
});
function fixture(t) {
  let calls = [],
    months = { [nov]: [row(1)] },
    now = Date.parse("2025-11-15Z");
  t.mock.method(Date, "now", () => now);
  t.mock.method(globalThis, "fetch", async (url) => {
    const [, base, name, suffix] = url.match(/^(.*player\/)([^/]+)(.*)$/);
    const m = suffix.slice(-7);
    if (!suffix) return Response.json({ username: name });
    if (suffix === "/stats") return Response.json({});
    if (suffix.endsWith("archives"))
      return Response.json({
        archives: Object.keys(months).map((m) => base + name + "/games/" + m),
      });
    calls.push(m);
    if (!months[m]) return new Response("", { status: 403 });
    return Response.json({ games: months[m] });
  });
  const run = (cache = {}, extra = {}) =>
    chessCom(
      { name: " Alice ", speed: "", rated: false, limit: 25, ...extra },
      new AbortController().signal,
      () => {},
      cache,
    );
  return { calls, months, run, date: (d) => (now = Date.parse(d + "Z")) };
}
for (const [title, day] of [
  ["unfinished November", "2025-12-10"],
  ["UTC rollover", "2025-12-01"],
  ["six months", "2026-06-01"],
]) {
  test(title, async (t) => {
    let { run, date, months } = fixture(t),
      old = await run();
    months[nov].push(row(2));
    months[dec] = [row(3)];
    date(day);
    assert.equal((await run(old.cache)).rows.length, 3);
  });
}
for (const scenario of [
  "limit",
  "account",
  "filter",
  "corrupt",
  "manual",
  "expired",
  "failure",
  "duplicate",
  "empty",
]) {
  test("month cache " + scenario, async (t) => {
    let { run, date, months, calls } = fixture(t);
    date("2026-01-04");
    months[dec] = [row(2), row(3, "daily")];
    let { cache } = await run();
    calls.length = 0;
    if (scenario === "failure") {
      months[dec] = null;
      let copy = structuredClone(cache);
      await assert.rejects(run(cache));
      assert.deepEqual(cache, copy);
      return;
    }
    if (scenario === "empty") {
      months[dec] = [];
      months[nov] = [];
      assert.equal((await run(cache, { fullRefresh: true })).rows.length, 0);
      return;
    }
    if (scenario === "limit") {
      months[dec] = Array.from({ length: 30 }, (_, i) => row(i + 4));
      let first = await run(cache);
      assert.equal(first.rows.length, 25);
      assert.equal((await run(first.cache, { limit: 250 })).rows.length, 31);
      return;
    }
    if (scenario === "duplicate") months[dec].push(row(1));
    if (scenario === "corrupt") cache["chess.com:alice:" + nov].games = [null];
    if (scenario === "expired") date("2026-07-01");
    let result = await run(cache, {
      name: scenario === "account" ? "bob" : "alice",
      fullRefresh: scenario === "manual",
      speed: scenario === "filter" ? "daily" : "",
    });
    assert.equal(result.rows.length, scenario === "filter" ? 1 : 3);
    assert.equal(
      calls.includes(nov),
      ["account", "manual", "expired", "corrupt"].includes(scenario),
    );
  });
}
