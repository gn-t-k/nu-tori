import type { MenuRow } from "./menu-row";
import { toItemKey } from "./to-item-key";

// 「見本丼（小盛り）」と「見本丼」の「小盛り」のように、大きさを品名と大きさのどちらに書くかは、読むたびに違う
export const toRowLabelKey = ({ name, size }: Pick<MenuRow, "name" | "size">): string =>
  toItemKey(`${name}${size ?? ""}`).replaceAll(/[()]/gu, "");
