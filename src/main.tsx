import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { Publication } from "./publication";
class Boundary extends React.Component<
  React.PropsWithChildren,
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main>
        <h1>We couldn’t load this page.</h1>
        <p>Your saved games are still in this browser.</p>
        <a href="/">Return home</a> · <a href="/profile/">Manage data</a>
      </main>
    ) : (
      this.props.children
    );
  }
}
const root = document.getElementById("root")!;
const app = (
  <Boundary>
    <Publication
      initialGame={JSON.parse(
        document.getElementById("featured-game")?.textContent || "null",
      )}
      path={document.body.dataset.path}
    />
  </Boundary>
);
if (document.body.dataset.path === "/") hydrateRoot(root, app);
else createRoot(root).render(app);
