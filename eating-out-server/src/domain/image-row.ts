import type { MenuRow } from "./menu-row";

// isTakeoutOnly は、持ち帰りか宅配だけの値を並べた表の品であること
export type ImageRow = MenuRow & { isTakeoutOnly: boolean };
