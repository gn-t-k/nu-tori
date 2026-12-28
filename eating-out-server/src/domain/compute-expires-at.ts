import { freshDays } from "./fresh-days";

export const computeExpiresAt = (checkedAt: Date, retractedAt: Date | null = null): Date => {
  const expiresAt = new Date(checkedAt.getTime() + freshDays * 86_400_000);
  return retractedAt !== null && retractedAt < expiresAt ? retractedAt : expiresAt;
};
