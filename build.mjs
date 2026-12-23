import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { build } from "esbuild";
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
for (const f of "404 404.html about archive.json bookmarks challenges collections daily games icon.svg images index.html inter.txt inter.woff2 pgn pieces.txt play players robots.txt".split(
  " ",
))
  fs.cpSync(f, "dist/" + f, { recursive: true });
const read = (f) => fs.readFileSync(f, "utf8");
let bundle = read("site.js");
function patch(a, b) {
  if (!bundle.includes(a)) throw Error(a);
  bundle = bundle.replace(a, () => b);
}
patch("if(Me){i(f.slice", "if(Me){if(I>0)return;i(f.slice");
patch("n(u+1),u+1", 'P(""),xe([]),ca(null),n(u+1),u+1');

patch(
  "let ee={outcome:I",
  'if(I!=="Revealed")su("challenge_solved",e);let ee={outcome:I',
);
patch("if(pe){let j=ib", 'if(pe){su("challenge_attempted",e);let j=ib');
patch(
  "(0,mb.hydrateRoot)(document",
  'window.QF={React:h.default,root:mb.createRoot,Board:kp,colors:cb};document.body.dataset.study?mb.createRoot(document.querySelector("#root")).render(h.default.createElement(Pb,{path:document.body.dataset.path})):(0,mb.hydrateRoot)(document',
);

patch(
  "r(Math.floor(Date.now()/864e5))",
  "(window.mountStudy?.(),r(Math.floor(Date.now()/864e5)))",
);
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
  entryPoints: ["src/app.tsx", "src/worker.ts"],
  define: { USE_PROXY: JSON.stringify(process.env.QF_PROXY === "1") },
  external: ["/replay.js"],
  bundle: true,
  minify: true,
  outdir: "dist",
  target: "es2022",
});
fs.writeFileSync("dist/site.js", read("dist/app.js") + "\n" + bundle);
await build({
  entryPoints: ["src/replay.ts"],
  bundle: true,
  minify: true,
  outdir: "dist",
  format: "esm",
});
for (const f of [
  "Copying.txt",
  "AUTHORS",
  ...fs
    .readdirSync("node_modules/stockfish/src")
    .filter((x) => x.includes("lite-single"))
    .map((x) => "src/" + x),
])
  fs.copyFileSync("node_modules/stockfish/" + f, "dist/" + f.split("/").at(-1));
