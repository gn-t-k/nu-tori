export type RetractAnswer =
  | { result: "unknown_shop" }
  | { result: "no_menu"; shop: string }
  | { result: "retracted"; shop: string; retracted: MenuOutline; next: MenuOutline | null };

export type MenuOutline = { registeredAt: string; checkedAt: string; itemCount: number };
