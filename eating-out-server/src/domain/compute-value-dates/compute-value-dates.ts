import { normalizeName } from "../normalize-name";

export type ReadMenu = { readAt: Date; sizes: ReadMenuSize[] };

export type ReadMenuSize = {
  name: string;
  size: string | null;
  // 比べる値。並び順は、どの表でも同じにそろえて渡す
  values: (number | null)[];
};

export type ValueDates = { firstRegisteredAt: Date; valuesChangedAt: Date };

// 品名と大きさの字をそろえた鍵ごとに、表から表への値の組を比べる。同じ鍵の行が1つの表に2つ以上あっても、組として比べる
export const computeValueDates = (
  menus: readonly ReadMenu[],
): ((name: string, size: string | null) => ValueDates | undefined) => {
  const known = new Map<string, ValueDates & { values: string }>();
  for (const { readAt, sizes } of menus) {
    for (const [key, rows] of Map.groupBy(sizes, ({ name, size }) => toValueKey(name, size))) {
      const values = JSON.stringify(rows.map((row) => JSON.stringify(row.values)).toSorted());
      const before = known.get(key);
      known.set(key, {
        firstRegisteredAt: before?.firstRegisteredAt ?? readAt,
        valuesChangedAt: before?.values === values ? before.valuesChangedAt : readAt,
        values,
      });
    }
  }
  return (name, size) => known.get(toValueKey(name, size));
};

const toValueKey = (name: string, size: string | null): string =>
  JSON.stringify([normalizeName(name), normalizeName(size ?? "")]);
