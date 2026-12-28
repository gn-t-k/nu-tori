import type { MenuItem, MenuSize } from "./menu";

export type MenuRow = Pick<MenuItem, "section" | "name"> & MenuSize;

export type NonEmpty<T> = [T, ...T[]];
