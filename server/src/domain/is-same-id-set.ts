// 重なりの無い left が、right と同じ ID の組か
export const isSameIdSet = (left: readonly string[], right: readonly string[]): boolean => {
  const rightSet = new Set(right);
  return (
    new Set(left).size === left.length &&
    left.length === rightSet.size &&
    left.every((id) => rightSet.has(id))
  );
};
