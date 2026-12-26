import React from "react";
export function Select({ label, items, value, set }) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {items.map((x) => (
          <option key={x} value={x}>
            {x || "All"}
          </option>
        ))}
      </select>
    </label>
  );
}
export const link = (g) =>
  g.title ? "/games/" + g.slug + "/" : "/library/?game=" + g.slug;
export const title = (g) => g.white + " – " + g.black + " · " + g.year;
export const source =
  "https://github.com/nmrugg/stockfish.js/tree/602fd7e1a571a2be71f242942db90483731f2a1f";
