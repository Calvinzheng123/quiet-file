import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" }),
  p = await b.newPage();
p.on("pageerror", (e) => console.log(e.message, e.stack.slice(0, 200)));
p.on("console", (m) => {
  if (m.type() === "error") console.log(m.text().slice(0, 190));
});
p.setDefaultTimeout(5000);
for (const route of ["/", "/profile/"]) {
  await p.goto("http://127.0.0.1:8045" + route);
  await p.waitForTimeout(450);
  console.log((await p.locator("body").innerText()).slice(0, 250));
}
await p
  .locator("input[type=file]")
  .setInputFiles("pgn/reti-tartakower-1910.pgn");
await p.locator("input[placeholder]").fill("Richard Réti");
await p.getByText("Analyze my games").click();
await p.waitForTimeout(800);
console.log((await p.locator("body").innerText()).slice(0, 500));
await b.close();
