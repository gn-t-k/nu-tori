// 手元の推定結果（写真20枚・文32通、各3回）の材料に、成分表の kcal を付けて items.json に書き出す。API は使わない
import { readFileSync, writeFileSync } from "node:fs";
const R = "/home/user/nu-tori/server/src/domain/food-composition/";
const { createFoodCompositionSearch } = await import(R + "create-food-composition-search.ts");
const foods = JSON.parse(readFileSync(R + "food-composition-table.json", "utf8")).foods;
const search = createFoodCompositionSearch(foods);
const E = "/mnt/project-files/eating-out/";
const rows = [
  ...JSON.parse(readFileSync(E + "photos/photo.json", "utf8")).filter((x: any) => !x.shop && !x.caption).map((x: any) => ({ kind: "写真", id: x.id, dishes: x.dishes })),
  ...JSON.parse(readFileSync(E + "identify/written.json", "utf8")).filter((x: any) => !x.shop).map((x: any) => ({ kind: "文", id: x.body, dishes: x.dishes })),
];
const out = rows.map((r) => ({ ...r, dishes: undefined, items: r.dishes.flatMap((d: any) => d.ingredients.map((i: any) => {
  const [f] = search.findCandidates(i.foodCompositionQuery, 1);
  return { dish: d.name, name: i.name, query: i.foodCompositionQuery, grams: i.edibleGrams, food: f?.name.replaceAll("\u3000", " "), number: f?.foodNumber, per100: f?.nutrients.energy_kcal ?? null, kcal: Math.round(((f?.nutrients.energy_kcal ?? 0) * i.edibleGrams) / 100) };
})) }));
writeFileSync(process.argv[2], JSON.stringify(out, null, 1));
