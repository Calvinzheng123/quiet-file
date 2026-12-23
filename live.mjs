import { chromium } from "playwright";
let b = await chromium.launch({ channel: "chrome" }),
  p = await b.newPage();
p.on("console", (msg) => {
  if (msg.type() === "error") console.log(msg.text().slice(0, 210));
});
p.on("requestfailed", (r) => console.log(r.failure()?.errorText));
await p.goto("http://127.0.0.1:8045/profile/");
for (let suffix of ["", "/stats", "/games/archives", "/games/2024/01"]) {
  console.log(
    suffix,
    await p.evaluate(async (s) => {
      try {
        let r = await fetch("https://api.chess.com/pub/player/hikaru" + s, {
          credentials: "omit",
          referrerPolicy: "no-referrer",
        });
        return [r.status, r.ok ? Object.keys(await r.json()) : null];
      } catch (e) {
        return e.message;
      }
    }, suffix),
  );
}
await b.close();
