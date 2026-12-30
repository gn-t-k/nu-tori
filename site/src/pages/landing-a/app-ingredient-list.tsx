import type { ExamplePhotoMeal } from "./example-photo-meals";

export const AppIngredientList = ({
  ingredients,
}: {
  ingredients: ExamplePhotoMeal["ingredients"];
}) => (
  <ul class="app-list">
    {ingredients.map((ingredient) => (
      <li class="app-list-row">
        <span>{ingredient.name}</span>
        <span>
          <span class="app-editable">{ingredient.quantity}</span>
          {/^[A-Za-z]/.test(ingredient.unit) ? " " : ""}
          <span class="app-secondary">{ingredient.unit}</span>
        </span>
      </li>
    ))}
  </ul>
);
