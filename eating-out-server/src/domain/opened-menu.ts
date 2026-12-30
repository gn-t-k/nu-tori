import type { Menu, MenuItem } from "./menu";
import type { FoundItems } from "./search-answer";

export type OpenedMenu = {
  shop: string;
  menu: Menu;
  composeFound: (found: { items: readonly MenuItem[]; omittedItems: number }) => FoundItems;
};
