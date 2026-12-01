export interface RouteResult {
  difficulty: number;
  tier: number;
  model: string;
  energyJ: number;
  largestEnergyJ: number;
  savedJ: number;
  savedPct: number;
}

export interface Router {
  score(prompt: string): RouteResult;
  features(text: string): number[];
  vocabSize: number;
}

export function loadRouter(model: unknown): Router;
