const mark = "持ち帰り";

// アプリも、この印で始まる区分を持ち帰りの品とみる
export const takeoutSection = {
  compose: (section: string | null): string => (section === null ? mark : `${mark} ${section}`),
  isUsedIn: (section: string | null): boolean =>
    section === mark || section?.startsWith(`${mark} `) === true,
};
