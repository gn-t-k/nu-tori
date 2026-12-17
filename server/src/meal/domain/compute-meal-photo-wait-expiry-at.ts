export const computeMealPhotoWaitExpiryAt = (receivedAt: Date): Date => {
  const waitDays = 30;
  return new Date(receivedAt.getTime() + waitDays * 24 * 60 * 60 * 1000);
};
