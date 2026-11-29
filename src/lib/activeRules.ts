// The meal rules in use (if any) and what you have every day. The planner is synchronous, so
// the saved settings are mirrored here in memory (like lib/rotation.ts). With no rules and
// nothing daily, nothing changes anywhere.
import { type AddSlot, applyDayRules, type Daily, dailyPortions, type DayRules, isAvoided, type MealRules, type Portion } from '../domain/mealRules';
import type { DayPlan, Settings } from '../types';

let rules: MealRules | null = null;
let chosen: Record<string, string> = {};
let daily: Daily = {};

/** Until you change them in Setup: 30 g of protein from powder, and salad. */
export function dailyOf(s: Pick<Settings, 'powder' | 'salad'>): { powder: number; salad: boolean } {
  return { powder: s.powder ?? 30, salad: s.salad ?? true };
}

/** Daily protein target as a range; the two ends match for a single number. */
export function proteinGoal(s: Pick<Settings, 'protein' | 'proteinMax'>): [number, number] {
  return [s.protein, Math.max(s.protein, s.proteinMax ?? s.protein)];
}

export function setActiveDaily(next: Daily): void {
  daily = next;
}

export function setActiveRules(next: MealRules | null | undefined, dayTypes: Record<string, string> = {}): void {
  rules = next ?? null;
  chosen = dayTypes;
}

/** True when a dish may be planned on this date. */
export function isAllowedOn(key: string | undefined, name: string, ingredients: string[] = []): boolean {
  return !rules || !key || !isAvoided(rules, key, name, ingredients);
}

/** The date's targets and added portions, or null when there are no rules. */
export function dayRules(key: string, day: DayPlan | undefined): DayRules | null {
  return rules && day ? applyDayRules(rules, key, day, chosen, daily) : null;
}

/** Everything added to a date's dishes: from the plan if there is one, else the daily foods. */
export function dayAdds(key: string, day: DayPlan): Record<AddSlot, Portion[]> {
  return dayRules(key, day)?.add ?? dailyPortions(daily, key, day);
}
