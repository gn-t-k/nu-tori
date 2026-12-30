export const aiPurposes = [
  "identify_shop",
  "find_first_menu",
  "read_first_menu",
  "find_menu_again",
  "read_menu_again",
] as const;
export type AiPurpose = (typeof aiPurposes)[number];

export type ResearchKind = "first" | "again";
export type ResearchActivity = "find" | "read";

export const researchPurposes = {
  first: { find: "find_first_menu", read: "read_first_menu" },
  again: { find: "find_menu_again", read: "read_menu_again" },
} as const satisfies Record<ResearchKind, Record<ResearchActivity, AiPurpose>>;
