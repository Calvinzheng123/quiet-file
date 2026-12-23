import fs from "node:fs";
import assert from "node:assert/strict";
let links = 0;
for (const file of fs
  .readdirSync("dist", { recursive: true })
  .filter((x) => x.endsWith(".html"))) {
  for (const [, url] of fs
    .readFileSync("dist/" + file, "utf8")
    .matchAll(/(?:href|src)="(\/[^"]+)"/g)) {
    links++;
    const path = "dist" + url.split(/[?#]/)[0];
    assert.ok(
      fs.existsSync(path.endsWith("/") ? path + "index.html" : path),
      file + " → " + path,
    );
  }
}
console.log(links, "static local references resolve");
