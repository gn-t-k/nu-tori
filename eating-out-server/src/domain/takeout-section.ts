const prefix = "持ち帰り ";

export const takeoutSection = {
  compose: (section: string): string => `${prefix}${section}`,
  // 持ち帰りの区分でなければ undefined
  parse: (section: string): string | undefined =>
    section.startsWith(prefix.trim()) ? section.slice(prefix.length) : undefined,
};
