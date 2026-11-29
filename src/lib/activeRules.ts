// The meal rules in use, if any. The planner is synchronous, so the saved rules are mirrored
// here in memory (like lib/rotation.ts). With no rules, nothing changes anywhere.
import { applyDayRules, type DayRules, isAvoided, type MealRules } from '../domain/mealRules';
import type { DayPlan } from '../types';

let rules: MealRules | null = null;
let chosen: Record<string, string> = {};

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
  return rules && day ? applyDayRules(rules, key, day, chosen) : null;
}
