declare module "*/replay.js" {
  export function frames(moves: string[]): string[];
  export function terminal(f: string): string | null;
}
declare const USE_PROXY: boolean;
