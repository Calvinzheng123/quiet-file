import { chromium, webkit, firefox } from "playwright";
import assert from "node:assert/strict";
for (const engine of process.env.ENGINE
  ? [{ chromium, webkit, firefox }[process.env.ENGINE]]
  : process.env.CI
    ? [chromium]
    : [chromium, firefox, webkit]) {
  const b = await engine.launch({
    timeout: 20000,
    ...(engine === chromium ? { channel: "chrome" } : {}),
  });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 100));
    });
    p.setDefaultTimeout(10000);
    const go = (path) =>
      p.goto((process.env.TEST_ORIGIN || "http://127.0.0.1:8045") + path);
    await go("/");
    await p.locator("#connect").waitFor();
    await p
      .getByRole("link", { name: "Find the move", exact: true })
      .first()
      .tap();
    await p.getByRole("button", { name: "Reveal" }).waitFor();
    for (const s of ["d3", "d8"])
      await p
        .locator('.board [data-square="' + s + '"]')
        .first()
        .tap();
    await p.getByText("Solved", { exact: true }).first().waitFor();
    for (const slug of ["lasker-thomas-1912", "morphy-opera-game-1858"]) {
      await go("/games/" + slug + "/?mode=challenge&utm_source=qa");
      await p.reload();
      await p.getByRole("button", { name: "Reveal" }).waitFor();
      assert.equal(await p.getByText("Run Stockfish").count(), 0);
      assert.equal(
        await p.evaluate(() =>
          performance
            .getEntriesByType("resource")
            .some((r) => /positions.json|catalog.json|wasm/.test(r.name)),
        ),
        false,
      );
    }
    await go("/profile/");
    await p.locator("input[type=file]").setInputFiles("data/1985.pgn");
    await p.locator("input[placeholder]").fill("Karpov, Anatoly");
    await p.getByText("Analyze my games", { exact: true }).tap();
    await p.getByText(/24 of 24/).waitFor();
    await go("/chess-dna/");
    await p.getByText("Download anonymous PNG").waitFor();
    await go("/positions/");
    await p.getByText("Find historical positions").tap();
    await p.getByText("Exact position").waitFor();
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "touch, direct challenge, refresh, PGN, twin, search passed",
    );
  } catch (e) {
    console.log(engine.name(), e.message.slice(0, 700));
    process.exitCode = 1;
  } finally {
    await b.close();
  }
}
