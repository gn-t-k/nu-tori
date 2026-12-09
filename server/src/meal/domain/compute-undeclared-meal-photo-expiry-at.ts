export const computeUndeclaredMealPhotoExpiryAt = (receivedAt: Date): Date => {
  const keptDays = 30;
  return new Date(receivedAt.getTime() + keptDays * 24 * 60 * 60 * 1000);
};
