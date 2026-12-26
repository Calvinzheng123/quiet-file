import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" }),
  p = await b.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message + " " + e.stack.slice(0, 120)));
p.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text().slice(0, 200));
});
p.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
const wait = () => p.waitForTimeout(320);
p.setDefaultTimeout(8000);
fs.mkdirSync("screens", { recursive: true });
async function go(url) {
  await p.goto((process.env.TEST_ORIGIN || "http://127.0.0.1:8045") + url);
  await wait();
}
async function shot(name) {
  await p.screenshot({ path: "screens/" + name + ".png" });
}
const click = (s) => p.getByText(s, { exact: true }).first().click();
try {
  await go("/");
  await shot("home");
  await p.locator("#connect").scrollIntoViewIfNeeded();
  await shot("onboarding");
  await go("/profile/");
  await shot("empty");
  await p.locator("input[placeholder]").fill("!");
  await click("Analyze my games");
  await shot("error");
  await p.locator("input[type=file]").setInputFiles("data/1985.pgn");
  await p.locator("input[placeholder]").fill("Karpov, Anatoly");
  await shot("upload");
  await click("Analyze my games");
  await shot("progress");
  await p.getByText(/24 of 24/).waitFor();
  await wait();
  await shot("profile");
  await go("/for-you/");
  await shot("for-you");
  await click("More like this");
  await go("/chess-dna/");
  await shot("dna");
  await p.getByText("Download anonymous PNG").waitFor();
  await go("/positions/");
  await p.locator("input[type=range]").press("ArrowRight");
  await click("Find historical positions");
  await p.getByText("Exact position").waitFor();
  await p.locator(".diagram").first().scrollIntoViewIfNeeded();
  await wait();
  await shot("comparison");
  await click("Analyze with Stockfish");
  await click("Run Stockfish");
  await p.getByText(/Analysis complete/).waitFor({ timeout: 30000 });
  console.log("Engine", await p.locator("details").last().innerText());
  const slider = p.locator("input[type=range]");
  await slider.press("ArrowRight");
  await p.getByText(/Analysis complete/).waitFor({ state: "hidden" });
  await p.getByLabel("Scope").selectOption("Recent 3");
  await click("Run Stockfish");
  await slider.press("ArrowRight");
  await click("Cancel analysis");
  await p.getByText("Cancelled", { exact: true }).waitFor();
  await go("/library/?game=match-1985-1");
  await shot("score");
  for (let width of [360, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await p.setViewportSize({ width, height: width < 800 ? 844 : 960 });
    for (let name of ["profile", "for-you", "chess-dna", "positions"]) {
      await go("/" + name + "/");
      if (name === "positions") {
        await click("Find historical positions");
        await p.getByText("Exact position").waitFor();
      }
      if (
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth + 1,
        )
      )
        errors.push([width, name]);
      if (width === 390)
        await shot("390-" + (name === "profile" ? "connected" : name));
    }
  }
  await go("/profile/");
  p.once("dialog", (d) => d.accept());
  await click("Delete my data");
  await wait();
  await p.getByText("Analyze my games").waitFor();
  for (const width of [360, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    await p.setViewportSize({ width, height: width < 800 ? 844 : 960 });
    for (let url of [
      "/",
      "/games/",
      "/games/reti-tartakower-1910/",
      "/games/reti-tartakower-1910/?mode=challenge",
      "/profile/",
      "/library/",
      "/collections/",
      "/play/",
      "/daily/",
    ]) {
      await go(url);
      const overflow = await p.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      if (overflow > 1) errors.push([width, url, overflow]);
      if (width === 390 || width === 1440)
        await shot(
          width +
            "-" +
            (url.split("/")[1] || "home") +
            (url.includes("mode")
              ? "challenge"
              : url.includes("reti")
                ? "viewer"
                : ""),
        );
      if (width === 390 && url === "/") {
        await p.getByLabel("Menu").click();
        await shot("mobile-nav");
      }
    }
    console.log("width", width, errors.length);
  }
  await go("/games/reti-tartakower-1910/?ply=0");
  await click("Analyze with Stockfish");
  await p.getByLabel("Scope").selectOption("Whole game");
  await p.getByLabel("Depth").selectOption("12");
  await click("Run Stockfish");
  await p.getByLabel("Next", { exact: true }).click();
  await click("Cancel analysis");
  await p.getByText("Cancelled", { exact: true }).waitFor();
  await go("/games/reti-tartakower-1910/?ply=0");
  const square = (s) => p.locator('.board [data-square="' + s + '"]').first();
  const original = await p.locator(".board").boundingBox();
  await square("e2").click();
  await square("e5").click();
  assert.match(await p.locator(".viewer").innerText(), /Starting position/i);
  await square("e2").dragTo(square("e4"), { steps: 12 });
  await wait();
  assert.match(await p.locator(".viewer .line").innerText(), /e4/i);
  assert.deepEqual(await p.locator(".board").boundingBox(), original);
  await p.getByLabel("Flip", { exact: true }).click();
  await p.getByLabel("Start", { exact: true }).click();
  await p.keyboard.press("ArrowRight");
  await wait();
  await go("/games/reti-tartakower-1910/");
  await wait();
  assert.match(await p.locator(".viewer").innerText(), /e4/i);
  await go("/games/reti-tartakower-1910/?mode=challenge");
  for (let s of ["d3", "d8"])
    await p
      .locator('.board [data-square="' + s + '"]')
      .first()
      .click();
  await wait();
  console.log((await p.locator(".viewer").innerText()).slice(-280));
  await shot("solved");
  assert.match(await p.locator(".viewer").innerText(), /Solved|correct/i);
  await go("/profile/");
  let calls = [];
  await p.route("https://api.chess.com/**", (route) => {
    const suffix = route.request().url().split("sample")[1];
    calls.push(suffix);
    const url = "https://api.chess.com/pub/player/sample/games/2024/01";
    let g = {
      url: "game1",
      rules: "chess",
      time_class: "rapid",
      rated: true,
      end_time: 1722000000,
      pgn: fs
        .readFileSync("pgn/reti-tartakower-1910.pgn", "utf8")
        .replace("Richard Réti", "sample"),
    };
    return route.fulfill({
      json: {
        "": { username: "sample" },
        "/stats": { chess_rapid: { last: { rating: 1200 } } },
        "/games/archives": { archives: [url] },
        "/games/2024/01": { games: [g, g] },
      }[suffix],
    });
  });
  await p.locator("input[placeholder]").fill("sample");
  await click("Analyze my games");
  await p.getByText(/1 of 1 games.*rapid 1200/).waitFor();
  assert.equal(calls.length, 4);
  await p.reload();
  await p.getByText(/1 of 1 games.*rapid 1200/).waitFor();
  await click("Disconnect");
  await p.getByText("Analyze my games").waitFor();
} finally {
  console.log("Errors", errors.slice(0, 10));
  await b.close();
}
assert.equal(errors.length, 0);
