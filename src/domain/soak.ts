// What has to go into water the night before a meal (rajma, chole, chana and so on).
import type { DayPlan, Slot } from '../types';
import { ingredientKey, soakIngredient } from './ingredients';

export interface SoakTask {
  slot: Slot | 'snack';
  dish: string;
  items: string[];
}

/** Every ingredient that needs a night in water. Split dals and ready roasted chana don't. */
export function soakItems(ingredients: string[]): string[] {
  const out = ingredients.map(ingredientKey).filter((k) => soakIngredient([k]) !== null
    || (/\bchana\b/.test(k) && !/\b(dal|roasted|besan|flour|masala)\b/.test(k)));
  return [...new Set(out)];
}

type Adds = Partial<Record<Slot | 'snack' | 'preGym', { name: string; items: string[] }[]>>;

/** What to soak the night before this day: its dishes, and anything added to them. */
export function soakTasks(day: DayPlan | undefined, adds: Adds = {}): SoakTask[] {
  if (!day) return [];
  const meals: SoakTask[] = (['breakfast', 'lunch', 'dinner'] as const)
    .map((slot) => ({ slot, dish: day[slot].name, items: soakItems([...day[slot].i, ...(adds[slot] ?? []).flatMap((a) => a.items)]) }));
  const extras = [...(adds.snack ?? []), ...(adds.preGym ?? [])].filter((a) => soakItems(a.items).length > 0);
  if (extras.length) meals.push({ slot: 'snack', dish: extras.map((a) => a.name).join(', '), items: soakItems(extras.flatMap((a) => a.items)) });
  return meals.filter((t) => t.items.length > 0);
}
