import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
import stories from "./archive.json" with { type: "json" };
const index = stories.map(({ frames, notes, uci, moves, ...summary }) => ({
  ...summary,
  plies: moves.length,
}));
const define = {
  STORY_INDEX: JSON.stringify(index),
  USE_PROXY: JSON.stringify(process.env.QF_PROXY === "1"),
};
if (
  !fs.existsSync("dist/catalog.json") ||
  !fs.existsSync("dist/positions.json") ||
  [
    "data",
    "archive.json",
    ...fs.readdirSync("pgn").map((x) => "pgn/" + x),
    "src/features.ts",
    "pipeline.mjs",
    ...fs.readdirSync("data").map((s) => "data/" + s),
  ].some(
    (x) => fs.statSync(x).mtimeMs > fs.statSync("dist/catalog.json").mtimeMs,
  )
)
  execFileSync("npm", ["run", "data"], { stdio: "inherit" });
for (const file of fs.readdirSync("dist")) {
  if (!["catalog.json", "positions.json"].includes(file))
    fs.rmSync("dist/" + file, { recursive: true, force: true });
}
fs.mkdirSync("dist/stories");
for (const story of stories)
  fs.writeFileSync(
    "dist/stories/" + story.slug + ".json",
    JSON.stringify(story),
  );
for (const f of "404.html about bookmarks challenges collections daily games icon.svg images index.html inter.txt inter.woff2 pgn pieces.txt play players robots.txt".split(
  " ",
))
  fs.cpSync(f, "dist/" + f, { recursive: true });
const read = (f) => fs.readFileSync(f, "utf8");
for (let [path, title] of Object.entries({
  profile: "My Profile",
  "for-you": "For You",
  "chess-dna": "Find Your Historical Twin",
  positions: "Position explorer",
  library: "Championship archive",
})) {
  fs.mkdirSync("dist/" + path, { recursive: true });
  fs.writeFileSync(
    "dist/" + path + "/index.html",
    read("index.html").split("<title>")[0] +
      '<link rel="icon" href="/icon.svg"><title>' +
      title +
      ' | Quiet File</title><link rel="stylesheet" href="/style.css"></head><body data-study="true" data-path="/' +
      path +
      '/"><div id="root"></div><script src="/site.js"></script></body></html>',
  );
}
fs.writeFileSync(
  "dist/style.css",
  read("style.css") + "\n" + read("src/study.css"),
);
await build({
  entryPoints: ["src/main.tsx", "src/worker.ts", "src/retrieve.ts"],
  define,
  format: "esm",
  splitting: true,
  external: ["/replay.js"],
  bundle: true,
  minify: true,
  outdir: "dist",
  target: "es2022",
});
fs.renameSync("dist/main.js", "dist/site.js");
await build({
  entryPoints: ["src/replay.ts"],
  bundle: true,
  minify: true,
  outdir: "dist",
  format: "esm",
});
for (const name of ["Copying.txt", "AUTHORS"])
  fs.copyFileSync("node_modules/stockfish/" + name, "dist/" + name);
const dir = "node_modules/stockfish/src/";
const scripts = fs
  .readdirSync(dir)
  .filter((name) => /^stockfish-\S*lite-single[^\s]*\.js$/.test(name));
if (scripts.length !== 1)
  throw Error("Expected one lite-single Stockfish worker");
for (const ext of ["js", "wasm"])
  fs.copyFileSync(dir + scripts[0].slice(0, -2) + ext, "dist/stockfish." + ext);
await build({
  entryPoints: ["src/prerender.tsx"],
  outfile: ".cache/home.mjs",
  packages: "external",
  platform: "node",
  define,
  format: "esm",
  bundle: true,
  external: ["/replay.js"],
});
const { render } = await import("./.cache/home.mjs");
for (const file of fs
  .readdirSync("dist", { recursive: true })
  .filter((name) => name.endsWith(".html"))) {
  const target = "dist/" + file;
  let html = read(target).replace(
    '<script src="/site.js">',
    '<script type="module" src="/site.js">',
  );
  const path = html.match(/data-path="([^"]+)"/)?.[1];
  if (path && !html.includes('data-study="true"')) {
    const game =
      path === "/"
        ? stories[0]
        : stories.find((story) => path === "/games/" + story.slug + "/");
    const payload =
      path === "/"
        ? '<script type="application/json" id="featured-game">' +
          JSON.stringify(game).replaceAll("<", "\\u003c") +
          "</script>"
        : "";
    html =
      html.split('<div id="root">')[0] +
      '<div id="root">' +
      render(path, game) +
      "</div>" +
      payload +
      '<script type="module" src="/site.js"></script></body></html>';
  }
  fs.writeFileSync(target, html);
}
await import("./release.mjs");
