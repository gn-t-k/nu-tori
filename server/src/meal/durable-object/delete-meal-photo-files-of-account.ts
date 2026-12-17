import { computeMealPhotoKeyPrefix } from "./compute-meal-photo-key-prefix";

export const deleteMealPhotoFilesOfAccount = async (
  bucket: R2Bucket,
  accountId: string,
): Promise<void> => {
  const prefix = computeMealPhotoKeyPrefix(accountId);
  let cursor: string | undefined;
  do {
    const page = await bucket.list(cursor === undefined ? { prefix } : { prefix, cursor });
    if (page.objects.length > 0) {
      await bucket.delete(page.objects.map(({ key }) => key));
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor !== undefined);
};
