// Meal-planning logic built on the library.
import { LIB } from '../data';
import { DISHES } from '../data/cuisines';
import { isFishDish } from '../domain/ingredients';
import { dayAdds, isAllowedOn } from './activeRules';
import { addedCount, isInRotation } from './rotation';
import type { DayPlan, Diet, LibMeal, Meal, Slot } from '../types';
import { addDays, dkey } from './date';

const SLOTS: Slot[] = ['breakfast', 'lunch', 'dinner'];

/** Every plannable dish: the built-in library plus the onboarding dishes (snacks aren't planned). */
const ALL: LibMeal[] = (() => {
  const seen = new Set<string>();
  const out: LibMeal[] = [];
  const add = (m: LibMeal) => {
    const k = `${m.t}|${m.name.toLowerCase()}`;
    if (!seen.has(k)) { seen.add(k); out.push(m); }
  };
  LIB.forEach(add);
  DISHES.forEach((d) => {
    if (d.slot === 'snacks') return;
    add({ t: d.slot, n: d.name, name: d.name, p: d.p, v: d.veg, i: d.i.slice() });
  });
  return out;
})();

/**
 * Pick a meal for a slot: never fish, only dishes you ADDED on the Menu card (if none of
 * those fit this slot, any dish does), honouring diet, your meal rules for that date (if
 * any) and avoiding recent dishes.
 */
export function pick(type: Slot, diet: Diet, avoid: string[] = [], key?: string): Meal {
  const edible = ALL.filter((m) => m.t === type && !isFishDish(m.name, m.i) && !(diet === 'veg' && !m.v));
  // Rules that would leave nothing at all to eat can't be followed for this meal.
  const allowed = edible.filter((m) => isAllowedOn(key, m.name, m.i));
  const usable = allowed.length ? allowed : edible;
  const leaning = usable.filter((m) => !(diet === 'nonveg' && m.v && Math.random() > 0.35));
  const base = leaning.length ? leaning : usable;
  const added = base.filter((m) => isInRotation(m.name));
  const pool = added.length ? added : base;
  const fresh = pool.filter((m) => avoid.indexOf(m.name) < 0);
  const use = fresh.length ? fresh : pool;
  const m = use[Math.floor(Math.random() * use.length)] ?? pool[0];
  return { name: m.name, p: m.p, v: m.v, i: m.i.slice() };
}

export interface MenuChoice extends Meal {
  /** ADDED on the Menu card. */
  added: boolean;
}

/**
 * Every dish you may choose for a meal on a date: no fish, your diet, and nothing your plan
 * avoids that day. ADDED ones first, then by protein. Unlike pick(), un-added dishes are here too.
 */
export function menuFor(slot: Slot, diet: Diet, key?: string): MenuChoice[] {
  const added = (n: string) => addedCount() > 0 && isInRotation(n);
  return ALL
    .filter((m) => m.t === slot && !isFishDish(m.name, m.i) && !(diet === 'veg' && !m.v) && isAllowedOn(key, m.name, m.i))
    .map((m) => ({ name: m.name, p: m.p, v: m.v, i: m.i.slice(), added: added(m.name) }))
    .sort((a, b) => Number(b.added) - Number(a.added) || b.p - a.p || a.name.localeCompare(b.name));
}

export function seedDay(diet: Diet, avoid: string[] = [], key?: string): DayPlan {
  return {
    breakfast: pick('breakfast', diet, avoid, key),
    lunch: pick('lunch', diet, avoid, key),
    dinner: pick('dinner', diet, avoid, key),
  };
}

/** Every dish name currently in the plan (used to avoid repeats). */
export function recentNames(plan: Record<string, DayPlan>): string[] {
  const out: string[] = [];
  Object.values(plan).forEach((d) => SLOTS.forEach((s) => { if (d[s]) out.push(d[s].name); }));
  return out;
}

export function dayProtein(d?: DayPlan | null): number {
  if (!d) return 0;
  return d.breakfast.p + d.lunch.p + d.dinner.p;
}

/** Aggregate the next 7 days' ingredients into { item: count }. */
export function weekIngredients(plan: Record<string, DayPlan>): Record<string, number> {
  const today = new Date();
  const map: Record<string, number> = {};
  for (let i = 0; i < 7; i++) {
    const key = dkey(addDays(today, i));
    const day = plan[key];
    if (!day) continue;
    const count = (it: string) => {
      const k = it.toLowerCase().trim();
      map[k] = (map[k] ?? 0) + 1;
    };
    SLOTS.forEach((s) => {
      day[s].i.forEach(count);
    });
    Object.values(dayAdds(key, day)).forEach((ps) => ps.forEach((x) => x.items.forEach(count)));
  }
  return map;
}
