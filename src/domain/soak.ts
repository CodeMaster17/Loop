// What has to go into water the night before a meal (rajma, chole, chana and so on).
import type { DayPlan, Slot } from '../types';
import { ingredientKey, soakIngredient } from './ingredients';

export interface SoakTask {
  slot: Slot;
  dish: string;
  items: string[];
}

/** Every ingredient that needs a night in water. Split dals and ready roasted chana don't. */
export function soakItems(ingredients: string[]): string[] {
  const out = ingredients.map(ingredientKey).filter((k) => soakIngredient([k]) !== null
    || (/\bchana\b/.test(k) && !/\b(dal|roasted|besan|flour|masala)\b/.test(k)));
  return [...new Set(out)];
}

/** What to soak the night before this day. */
export function soakTasks(day: DayPlan | undefined): SoakTask[] {
  if (!day) return [];
  return (['breakfast', 'lunch', 'dinner'] as const)
    .map((slot) => ({ slot, dish: day[slot].name, items: soakItems(day[slot].i) }))
    .filter((t) => t.items.length > 0);
}
