// Shared domain types for Rasoi.

import type { MadeMeal } from './domain/made';
import type { MealRules } from './domain/mealRules';

export type Slot = 'breakfast' | 'lunch' | 'dinner';
/** Onboarding meal slots — includes evening snacks (the planner uses the 3 in Slot). */
export type OnbSlot = 'breakfast' | 'lunch' | 'snacks' | 'dinner';
export type Diet = 'veg' | 'both' | 'nonveg';
export type Lang = 'english' | 'hinglish';
export type Tab = 'plan' | 'menu' | 'grocery';
export type AuthMode = 'guest' | 'google';

/** A meal as it appears in a day's plan. */
export interface Meal {
  name: string;
  /** protein grams per serving */
  p: number;
  /** true = vegetarian */
  v: boolean;
  /** shopping ingredients */
  i: string[];
}

/** A meal entry in the built-in library (carries its slot). */
export interface LibMeal extends Meal {
  t: Slot;
  n: string; // display name (kept separate so LIB stays terse)
}

export interface DayPlan {
  breakfast: Meal;
  lunch: Meal;
  dinner: Meal;
}

export interface Recipe {
  name: string;
  protein: number;
  veg: boolean;
  why: string;
  items: string[];
}

export interface Settings {
  cookName: string;
  cookNum: string;
  diet: Diet;
  protein: number;
  /** Upper end of the daily protein target; same as `protein` for a single number. */
  proteinMax?: number;
  lang: Lang;
  reminder: boolean;
  /** Emojis in cook messages (default on). */
  emoji?: boolean;
  /** Protein (g) from protein powder each day; 0 = none. Missing = the default. */
  powder?: number;
  /** Salad with lunch and dinner (default on). */
  salad?: boolean;
}

/** Preferences captured during onboarding. */
export interface Prefs {
  authMode: AuthMode;
  /** chosen cuisine ids */
  cuisines: string[];
  /** chosen region ids */
  regions: string[];
  /** selected dish names per meal slot */
  menu: Record<OnbSlot, string[]>;
  /** kitchen item name -> already present */
  pantry: Record<string, boolean>;
}

/** The whole persisted app state. */
export interface Store {
  settings: Settings;
  /** date key (YYYY-MM-DD) -> plan */
  plan: Record<string, DayPlan>;
  /** grocery item -> checked off */
  done: Record<string, boolean>;
  /** currently viewed date key */
  cur: string;
  /** true until the user makes their first real edit (shows the "example" tag) */
  seeded: boolean;
  /** false until the onboarding flow is finished */
  onboarded: boolean;
  /** Version of the saved plan format/rules; see lib/replan.ts. Missing = 1. */
  planVersion?: number;
  /** onboarding choices */
  prefs: Prefs;
  /** Your own meal rules, pasted into Setup (see domain/mealRules.ts). Kept on this device only. */
  mealRules?: MealRules;
  /** date key -> type of day, when it differs from the weekly plan. */
  dayTypes?: Record<string, string>;
  /** "date|meal" -> what was used, for meals ticked as made (see domain/made.ts). */
  made?: Record<string, MadeMeal>;
  /** date key -> names of the extras added that day (domain/extras.ts). */
  extras?: Record<string, string[]>;
  /** "date|meal" -> how many times you changed that meal's salad. */
  saladPicks?: Record<string, number>;
}
