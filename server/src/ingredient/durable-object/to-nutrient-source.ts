import type { IngredientNutrientSource, ShopPublication } from "../domain/ingredient";

export const toNutrientSource = ({
  foodNumber,
  labelBasisGrams,
  enteredBasisGrams,
  shopPublication,
}: {
  foodNumber: string | null;
  labelBasisGrams: number | null;
  enteredBasisGrams: number | null;
  shopPublication: StoredShopPublication | null;
}): IngredientNutrientSource => {
  if (shopPublication !== null) {
    return {
      type: "shop_published",
      publication: {
        ...shopPublication,
        section: shopPublication.section ?? undefined,
        size: shopPublication.size ?? undefined,
      },
    };
  }
  if (enteredBasisGrams !== null) {
    return { type: "entered", basisGrams: enteredBasisGrams };
  }
  if (labelBasisGrams !== null) {
    return { type: "nutrition_label", labelBasisGrams };
  }
  if (foodNumber !== null) {
    return { type: "food_composition", foodNumber };
  }
  return { type: "estimated" };
};

type StoredShopPublication = Omit<ShopPublication, "section" | "size"> & {
  section: string | null;
  size: string | null;
};
