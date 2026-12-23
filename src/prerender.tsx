import React from "react";
import { renderToString } from "react-dom/server";
import { Publication } from "./publication";
export const home = renderToString(<Publication path="/" />);
