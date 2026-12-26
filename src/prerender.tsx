import React from "react";
import { renderToString } from "react-dom/server";
import { Publication } from "./publication";
export function render(path, initialGame) {
  return renderToString(<Publication path={path} initialGame={initialGame} />);
}
