// Meals ticked as made, and the Sunday order they lead to. A tick keeps a copy of what went
// into the meal, so later swaps or changes to dishes never alter what you used.
import type { Meal, Slot } from '../types';
import { defaultBuyMode, ingredientKey, titleCase } from './ingredients';

export interface MadeMeal {
  name: string;
  /** ingredients used, each once */
  items: string[];
}

export const MADE_SLOTS: Slot[] = ['breakfast', 'lunch', 'dinner'];

export const madeKey = (key: string, slot: Slot) => `${key}|${slot}`;

function parse(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12); // midday: no date shifts around clock changes
}

function format(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function shiftKey(key: string, days: number): string {
  const d = parse(key);
  d.setDate(d.getDate() + days);
  return format(d);
}

/** The Monday of the week a date is in. Weeks run Monday to Sunday; the order is on Sunday. */
export function weekStart(key: string): string {
  return shiftKey(key, -((parse(key).getDay() + 6) % 7));
}

export function weekKeys(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => shiftKey(monday, i));
}

/** "Mon 30 Nov" */
export function dayLabel(key: string): string {
  const d = parse(key);
  return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()]} ${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}`;
}

/** Only meals up to today can have been made. */
export const canTick = (key: string, today: string) => key <= today;

/** What a meal used: the dish and everything added to it. */
export function snapshot(meal: Meal, added: { items: string[] }[]): MadeMeal {
  const all = [...meal.i, ...added.flatMap((a) => a.items)].map(ingredientKey);
  return { name: meal.name, items: [...new Set(all)] };
}

/** ingredient -> how many ticked meals of that week used it */
export function usedInWeek(made: Record<string, MadeMeal> | undefined, monday: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const key of weekKeys(monday)) {
    for (const slot of MADE_SLOTS) {
      const m = made?.[madeKey(key, slot)];
      m?.items.forEach((i) => { out[i] = (out[i] ?? 0) + 1; });
    }
  }
  return out;
}

export function tickedCount(made: Record<string, MadeMeal> | undefined, monday: string): number {
  return weekKeys(monday).reduce((n, k) => n + MADE_SLOTS.filter((s) => made?.[madeKey(k, s)]).length, 0);
}

/** Ordered items are remembered per week, so each new week starts unticked. */
export const orderedKey = (monday: string, item: string) => `week ${monday}|${item}`;

/** The order as a WhatsApp message: what was used and not yet ordered. */
export function buildOrderMessage(used: Record<string, number>, isOrdered: (item: string) => boolean): string {
  const left = Object.keys(used).filter((i) => !isOrdered(i)).sort((a, b) => used[b] - used[a] || a.localeCompare(b));
  const group = (mode: 'weekly' | 'bulk') => left.filter((i) => defaultBuyMode(i) === mode).map((i) => `• ${titleCase(i)}`).join('\n') || '—';
  return `🛒 Order for the week (used in what we cooked):\n\n🥬 Fresh:\n${group('weekly')}\n\n🫙 Staples to check:\n${group('bulk')}`;
}
