import fs from "node:fs";
import stories from "./archive.json" with { type: "json" };
const origin = new URL(
  process.env.SITE_URL || process.env.CF_PAGES_URL || "http://127.0.0.1:8045",
).origin;
const output = "dist/";
const read = (name) => fs.readFileSync(name, "utf8");
const write = (name, value) => fs.writeFileSync(output + name, value);
const routes = [];
for (const file of fs
  .readdirSync(output, { recursive: true })
  .filter((f) => f.endsWith(".html"))) {
  const route = "/" + file.replace(/index\.html$/, "");
  const story = stories.find((g) => route === "/games/" + g.slug + "/");
  const raw = read(output + file);
  const title =
    route === "/"
      ? "Chess history you can play | Quiet File"
      : raw.match(/<title>(.*?)<\/title>/)?.[1] || "Quiet File";
  const description = story
    ? story.title +
      " · Replay " +
      story.white +
      " vs. " +
      story.black +
      " and solve the historical challenge."
    : "Discover chess history through the games you play. Replay master games, solve combinations and compare your openings with historical players.";
  const img = origin + "/images/" + (story || stories[0]).slug + ".png";
  const escape = (s) =>
    s
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;")
      .replaceAll("<", "&lt;");
  const url = origin + route;
  const meta =
    "<title>" +
    title +
    '</title><meta name="description" content="' +
    escape(description) +
    '"><link rel="canonical" href="' +
    url +
    '"><meta name="twitter:card" content="summary_large_image">' +
    Object.entries({
      title,
      description,
      url,
      image: img,
      type: story ? "article" : "website",
    })
      .map(
        ([k, v]) =>
          '<meta property="og:' + k + '" content="' + escape(v) + '">',
      )
      .join("") +
    '<script type="application/ld+json">' +
    JSON.stringify({
      "@context": "https://schema.org",
      "@type": "WebPage",
      url,
      name: title,
      description,
      image: img,
    }) +
    "</script>";
  const html = raw
    .replace(
      /<title>.*?<\/title>|<meta (?:name="description"|property="og:[^"]+")[^>]*>|<script type="application\/ld\+json">.*?<\/script>/g,
      "",
    )
    .replace("</head>", meta + "</head>");
  write(file, html);
  if (!/^\/(404|bookmarks|positions|profile)/.test(route)) routes.push(url);
}
write(
  "sitemap.xml",
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    routes.map((x) => "<url><loc>" + x + "</loc></url>").join("") +
    "</urlset>",
);
write(
  "robots.txt",
  "User-agent: *\nAllow: /\nSitemap: " + origin + "/sitemap.xml\n",
);
write(
  "_headers",
  `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  X-Frame-Options: DENY
  Content-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://api.chess.com; worker-src 'self' blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'
/images/*
  Cache-Control: public, max-age=86400
/inter.woff2
  Cache-Control: public, max-age=604800
/catalog.json
  Cache-Control: public, max-age=0, must-revalidate
/positions.json
  Cache-Control: public, max-age=0, must-revalidate
`,
);
const licenses = [
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "chess.js",
  "react-chessboard",
  "@dnd-kit/core",
  "@dnd-kit/modifiers",
  "@dnd-kit/accessibility",
  "@dnd-kit/utilities",
  "tslib",
].map((pkg) => {
  const dir = "node_modules/" + pkg + "/";
  const f = fs.readdirSync(dir).find((x) => /^licen[cs]e/i.test(x));
  if (!f) throw Error(pkg + " license missing");
  return pkg + "\n" + read(dir + f);
});
write(
  "credits.txt",
  [
    read("data/LICENSE.md"),
    "Opening taxonomy © Lichess contributors, CC0 https://github.com/lichess-org/chess-openings",
    "World Championship scores from https://www.pgnmentor.com/files.html. Original sources are linked per game.",
    "Stockfish.js 17.1 GPLv3, see Copying.txt, AUTHORS and https://github.com/nmrugg/stockfish.js/tree/602fd7e1a571a2be71f242942db90483731f2a1f",
    ...licenses,
  ].join("\n\n"),
);
for (const item of fs.readdirSync(output, { recursive: true }))
  if (fs.statSync(output + item).size > 25 * 1024 * 1024)
    throw Error("Oversize asset " + item);
