export const weightChangeDirections = ["lose", "gain"] as const;

export type WeightChangeDirection = (typeof weightChangeDirections)[number];
