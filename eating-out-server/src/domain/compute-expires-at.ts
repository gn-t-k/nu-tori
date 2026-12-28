import { freshDays } from "./fresh-days";

export const computeExpiresAt = (checkedAt: Date): Date =>
  new Date(checkedAt.getTime() + freshDays * 86_400_000);
