export const mapConcurrently = async <T, U>(
  items: readonly T[],
  { limit, map }: { limit: number; map: (item: T) => Promise<U> },
): Promise<U[]> => {
  const results: U[] = [];
  const entries = items.entries();
  const work = async () => {
    for (const [index, item] of entries) results[index] = await map(item);
  };
  await Promise.all(Array.from({ length: limit }, work));
  return results;
};
