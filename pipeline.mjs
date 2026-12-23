import fs from "node:fs";
import { parse, features, split } from "./src/features.ts";
import curated from "./archive.json" with { type: "json" };
const names = {
  Steinitz: "Wilhelm Steinitz",
  Kasparov: "Garry Kasparov",
  Capablanca: "José Raúl Capablanca",
  Fischer: "Bobby Fischer",
  Tal: "Mikhail Tal",
  Spassky: "Boris Spassky",
  Petrosian: "Tigran Petrosian",
};
function normalize(n) {
  const [last, first] = n.split(", ");
  return (first && names[last] && last!=="Tal" ? names[last] : n==="Tal, Mihail"?"Mikhail Tal":null) || (first ? first + " " + last : n);
}
const catalog = [],
  positions = {},
  seen = new Set(),
  report = { duplicates: 0, rejected: [], accepted: {}, curated: 0 };
function add(raw, file, g) {
  let board = parse(raw),
    h = board.getHeaders(),
    history = board.history({ verbose: true }),
    moves = history.map((m) => m.san);
  if (g && moves.join() != g.moves.join()) throw Error(g.slug);
  if (moves.length < 2) throw Error("No reply / forfeit");
  let key = moves.join();
  if (seen.has(key)) {
    report.duplicates++;
    return;
  }
  seen.add(key);
  const sides = [h.White, h.Black].map((n) => {
    const { id, moves, white, black, opponent, ...rest } = features(board, n);
    return rest;
  });
  let year = g?.year || Number(h.Date.slice(0, 4)),
    slug = g?.slug || "match-" + year + "-" + h.Round.replace(/[^\d.]/g, "");
  if(h.GameURL){
   if(!/^https:\/\/lichess.org\/broadcast\/[\w/-]+$/.test(h.GameURL))throw Error('Invalid game source')
   slug='broadcast-'+h.GameURL.split('/').slice(-2).join('-')
  }
  if (positions[slug])
    slug += "-" + normalize(h.White).split(" ").at(-1).toLowerCase();
  positions[slug] = history.map((m) =>
    m.before.split(" ").slice(0, 4).join(" "),
  );
  positions[slug].push(board.fen().split(" ").slice(0, 4).join(" "));
  const critical = history.flatMap((m, i) => (/[+#=]/.test(m.san) ? [i] : []));
  catalog.push({
    slug,
    year,
    white: g?.white || (h.GameURL?broadcastName(h.White):normalize(h.White)),
    black: g?.black || (h.GameURL?broadcastName(h.Black):normalize(h.Black)),
    license:h.GameURL?"CC BY-SA 4.0":undefined, source: h.GameURL || g?.source || "https://www.pgnmentor.com/events/WorldChamp" + file,
    event: g?.event || h.Event + " · round " + h.Round,
    result: h.Result,
    sides,
    moves,
    critical,
    title: g?.title,
    level: g?.level,
    tags: g?.tags,
  });
  if (g) report.curated++;
  else report.accepted[file] = (report.accepted[file] || 0) + 1;
}
for (const g of curated)
  add(fs.readFileSync("pgn/" + g.slug + ".pgn", "utf8"), "", g);
for (const file of fs
  .readdirSync("data")
  .filter((x) => x.endsWith(".pgn"))
  .sort()) {
  for (const [i, raw] of split(
    fs.readFileSync("data/" + file, "utf8"),
  ).entries()) {
    try {
      add(raw, file);
    } catch (e) {
      report.rejected.push([file, i + 1, e.message]);
    }
  }
}
fs.mkdirSync("dist", { recursive: true });
for (const [k, v] of Object.entries({ catalog, positions }))
  fs.writeFileSync("dist/" + k + ".json", JSON.stringify(v));
fs.writeFileSync(
  "validation.json",
  JSON.stringify({ ...report, total: catalog.length }, null, 2),
);
console.log(
  catalog.length,
  "legal scores,",
  report.rejected.length,
  "excluded",
);

function broadcastName(name){
 if(/^(Tan, Zhongyi|Wei, Yi|Lei, Tingjie|Ju, Wenjun|Ding, Liren|Wang,|Zhu,|Lu,|Yu,|Bu,|Xu,|Li,|Zhao,)/.test(name))return name.replace(',','')
 return name.split(', ').reverse().join(' ')
}
