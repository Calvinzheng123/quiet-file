import { nearest } from "./search";
let index: Promise<Record<string, string[]>>;
onmessage = async ({ data: { fen, id } }) => {
  try {
    index ??= fetch("/positions.json").then((r) => {
      if (!r.ok) throw Error();
      return r.json();
    });
    const positions = await index;
    const hits = nearest(fen, positions);
    postMessage({
      id,
      hits,
      positions: Object.fromEntries(
        hits.map((h) => [h.slug, positions[h.slug]]),
      ),
    });
  } catch {
    index = undefined;
    postMessage({ id, error: true });
  }
};
