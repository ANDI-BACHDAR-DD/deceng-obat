import type { Checked } from "./check";
import { BRANDS, SUBSTANCE_IDS, substanceName, type SubstanceId } from "./substances";

export type Choice = { name: string; ingredient: string; contains: readonly SubstanceId[] };

/** Brands first, because that is the name on the box. A substance that is called like a brand appears once. */
export const CHOICES: readonly Choice[] = [
  ...BRANDS.map((brand) => ({ name: brand.name, ingredient: brand.contains.map(substanceName).join(" + "), contains: brand.contains })),
  ...SUBSTANCE_IDS.filter((id) => !BRANDS.some((brand) => brand.name.toLowerCase() === substanceName(id).toLowerCase())).map((id) => ({ name: substanceName(id), ingredient: substanceName(id), contains: [id] })),
];

/** What starts with the words comes before what only has them inside, and a name before an ingredient. */
export function searchMedicines(query: string, most = 7): Choice[] {
  const words = query.trim().toLowerCase();
  if (words.length < 2) return [];
  const rank = (choice: Choice): number => {
    const name = choice.name.toLowerCase();
    const ingredient = choice.ingredient.toLowerCase();
    if (name === words) return 0;
    if (name.startsWith(words)) return 1;
    if (ingredient.startsWith(words)) return 2;
    if (name.includes(words)) return 3;
    return ingredient.includes(words) ? 4 : 9;
  };
  return CHOICES.map((choice) => ({ choice, at: rank(choice) })).filter(({ at }) => at < 9).sort((a, b) => a.at - b.at || a.choice.name.localeCompare(b.choice.name, "id")).slice(0, most).map(({ choice }) => choice);
}

/** A medicine that somebody only asks about. Nobody knows its hours yet, so a rule about hours always speaks up. */
export const asked = (name: string, ingredient = name): Checked => ({ id: `asked:${name.toLowerCase()}`, brand_name: name, generic_active_ingredient: ingredient, slots: [], meal_timing: "ANYTIME" });
