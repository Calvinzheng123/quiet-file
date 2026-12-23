interface Window {
  mountStudy: () => void;
  QF: {
    React: typeof import("react");
    Board: import("react").ComponentType<any>;
    colors: object;
    root: (el: Element) => { render: (component: React.ReactNode) => void };
  };
}
declare module "*/replay.js" {
  export function frames(moves: string[]): string[];
  export function terminal(f: string): string | null;
}
declare const USE_PROXY: boolean;
