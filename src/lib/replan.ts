// One-time upgrades to the saved week plan (the legacy AsyncStorage store).
// v2: no fish or seafood — drop fish from onboarding choices and re-plan the next 7 days.
import { isFishDish, isRemovedDish } from '../domain/ingredients';
import { LIB } from '../data';
import { DISHES } from '../data/cuisines';
import { madeKey } from '../domain/made';
import type { DayPlan, Meal, Slot, Store } from '../types';
import { isAllowedOn } from './activeRules';
import { addDays, dkey } from './date';
import { pick, recentNames, seedDay } from './plan';
import { seedDayFromPrefs } from './prefs';

export const PLAN_VERSION = 2;

/** Dishes that were renamed: saved weeks and picks follow. */
const RENAMED: Record<string, string> = {
  'Idli + Chutney (3)': 'Idli + Chutney (8)',
  'Idli + Sambar (3)': 'Idli + Sambar (8)',
  Uttapam: 'Uttapam + Chutney',
};

function dishNamed(name: string): Meal | null {
  const lib = LIB.find((x) => x.name === name);
  if (lib) return { name, p: lib.p, v: lib.v, i: lib.i.slice() };
  const d = DISHES.find((x) => x.name === name);
  return d ? { name, p: d.p, v: d.veg, i: d.i.slice() } : null;
}

/** A removed dish that another one takes the place of, instead of a random pick. */
function successor(name: string): Meal | null {
  if (!/moong dal chill?a/i.test(name)) return null;
  return dishNamed('Idli + Chutney (8)');
}

/** 60 g was only the old default: move it to 130–140 g once. A target you pick has proteinMax, so it stays. */
export function upgradeTarget(s: Store): boolean {
  if (s.settings.proteinMax !== undefined || s.settings.protein !== 60) return false;
  s.settings.protein = 130;
  s.settings.proteinMax = 140;
  return true;
}

const SLOTS: Slot[] = ['breakfast', 'lunch', 'dinner'];

function hasChosenDishes(s: Store): boolean {
  return SLOTS.some((slot) => (s.prefs?.menu?.[slot] ?? []).length > 0);
}

/** Fresh plan for one day: from the user's chosen dishes if any, else the library. */
export function newDay(s: Store, avoid: string[]): DayPlan {
  return hasChosenDishes(s) ? seedDayFromPrefs(s.prefs, s.settings.diet) : seedDay(s.settings.diet, avoid);
}

/**
 * Bring a saved store up to PLAN_VERSION. Mutates `s`; returns true if anything changed.
 * Also replaces any fish or removed dish still in the plan (older days included), and only
 * that meal, so the rest of the week stays as it was.
 */
export function upgradePlan(s: Store, today: Date = new Date()): boolean {
  let changed = false;

  if ((s.planVersion ?? 1) < PLAN_VERSION) {
    if (s.prefs?.menu) {
      for (const slot of Object.keys(s.prefs.menu) as (keyof typeof s.prefs.menu)[]) {
        s.prefs.menu[slot] = s.prefs.menu[slot].filter((name) => !isFishDish(name));
      }
    }
    for (let i = 0; i < 7; i++) delete s.plan[dkey(addDays(today, i))];
    for (let i = 0; i < 7; i++) s.plan[dkey(addDays(today, i))] = newDay(s, recentNames(s.plan));
    s.cur = dkey(today);
    s.planVersion = PLAN_VERSION;
    changed = true;
  }

  if (s.prefs?.menu) {
    for (const slot of Object.keys(s.prefs.menu) as (keyof typeof s.prefs.menu)[]) {
      const kept = s.prefs.menu[slot].filter((name) => !isRemovedDish(name)).map((name) => RENAMED[name] ?? name);
      if (kept.join('|') !== s.prefs.menu[slot].join('|')) { s.prefs.menu[slot] = kept; changed = true; }
    }
  }

  for (const [key, day] of Object.entries(s.plan)) {
    for (const slot of SLOTS) {
      const meal = day[slot];
      const renamed = meal && RENAMED[meal.name];
      if (renamed) {
        day[slot] = dishNamed(renamed) ?? { ...meal, name: renamed };
        changed = true;
      }
      // A meal you already made stays as it was.
      if (meal && !s.made?.[madeKey(key, slot)] && (isFishDish(meal.name, meal.i) || isRemovedDish(meal.name))) {
        day[slot] = successor(meal.name) ?? pick(slot, s.settings.diet, [meal.name]);
        changed = true;
      }
    }
  }
  return changed;
}

/**
 * Make the next 7 days follow the meal rules in use, replacing only meals that break them.
 * Mutates `s`; returns how many meals were replaced.
 */
export function followRules(s: Store, today: Date = new Date()): number {
  let replaced = 0;
  for (let i = 0; i < 7; i++) {
    const key = dkey(addDays(today, i));
    const day = s.plan[key];
    if (!day) continue;
    for (const slot of SLOTS) {
      if (s.made?.[madeKey(key, slot)] || isAllowedOn(key, day[slot].name, day[slot].i)) continue;
      day[slot] = pick(slot, s.settings.diet, [...recentNames(s.plan)], key);
      replaced += 1;
    }
  }
  return replaced;
}
