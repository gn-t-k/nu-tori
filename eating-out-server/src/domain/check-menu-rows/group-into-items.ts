import type { MenuItem } from "../menu";
import type { MenuRow } from "../menu-row";
import { toLabel } from "./to-label";

export const groupIntoItems = (rows: readonly MenuRow[]): MenuItem[] =>
  [...Map.groupBy(rows, ({ section, name }) => JSON.stringify([section, name])).values()].flatMap(
    (sizes) => {
      const [first] = sizes;
      if (first === undefined) return [];
      const uniqueSizes = new Map(sizes.map((row) => [toSizeKey(row), row]));
      return [
        {
          section: first.section,
          name: first.name,
          sizes: [...uniqueSizes.values()].map(
            ({ section: _section, name: _name, ...size }) => size,
          ),
        },
      ];
    },
  );

export const toSizeKey = ({ section, name, size }: MenuRow): string =>
  JSON.stringify([section, name, size].map((text) => toLabel(text ?? "")));
