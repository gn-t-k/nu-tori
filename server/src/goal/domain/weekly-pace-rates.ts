import type { ProposalPace } from "./proposal-pace";
import type { WeightChangeDirection } from "./weight-change-direction";

export const weeklyPaceRates = {
  lose: { gentle: 0.0025, standard: 0.005, hard: 0.0075 },
  gain: { gentle: 0.0015, standard: 0.003, hard: 0.005 },
} as const satisfies Record<WeightChangeDirection, Record<ProposalPace, number>>;
