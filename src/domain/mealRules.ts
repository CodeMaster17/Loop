// Optional meal rules the user pastes into Setup: targets per type of day, foods to avoid
// (always or on some weekdays), and portions added to meals to reach the protein target.
// Pure and generic: the rules themselves are the user's own data and stay on their device.
import type { Meal, Slot } from '../types';
import { isRemovedDish } from './ingredients';
import { EXTRAS } from './extras';
import { saladFor, saladKey, SALADS } from './salads';

export type Range = [number, number];
export type Weekday = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';
/** Where an added food goes: one of the three meals, the snack, or before training. */
export type AddSlot = Slot | 'snack' | 'preGym';

export interface Portion {
  name: string;
  /** grams of protein */
  protein: number;
  kcal?: number;
  /** grams of fibre; left out when not known */
  fibre?: number;
  /** shopping ingredients */
  items: string[];
  /** false = you handle it yourself, so it's left out of the cook's message. */
  cook: boolean;
  /** Not added to a dish whose name contains one of these words. */
  unlessDish: string[];
}

export interface FixedPortion extends Portion { slot: AddSlot }

export interface DayType {
  label: string;
  protein: Range;
  kcal?: Range;
  fibre?: Range;
  note?: string;
  /** The meal eaten after training on this type of day. */
  mealAfter?: Slot;
  /** Always added on this type of day. */
  add: FixedPortion[];
}

export interface AvoidRule {
  words: string[];
  /** Empty = every day. */
  days: Weekday[];
  /** Look only at dish names, or at ingredients too. */
  where: 'name' | 'any';
}

export interface MealRules {
  name: string;
  dayTypes: Record<string, DayType>;
  week: Record<Weekday, string>;
  /** The workout planned for a weekday, shown with that day's protein. */
  sessions?: Partial<Record<Weekday, string>>;
  avoid: AvoidRule[];
  mealProtein: Partial<Record<Slot | 'snack', Range>>;
  /** Choices per meal; the best-fitting ones are picked each day. */
  portions: Partial<Record<Slot | 'snack', Portion[]>>;
  /** Added every day. */
  always: FixedPortion[];
  /** Choices before training, on the day types listed. */
  preGym: { dayTypes: string[]; options: Portion[] } | null;
  notes: string[];
}

export const WEEKDAYS: Weekday[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const SLOTS: Slot[] = ['breakfast', 'lunch', 'dinner'];
const MEALS: (Slot | 'snack')[] = [...SLOTS, 'snack'];
const ADD_SLOTS: AddSlot[] = [...MEALS, 'preGym'];
const MAX_TEXT = 30000;

/* ---------------- Reading the pasted text ---------------- */

class RulesError extends Error {}
const fail = (m: string): never => { throw new RulesError(m); };

type Obj = Record<string, unknown>;
const own = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

function obj(v: unknown, what: string): Obj {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : fail(`${what} is missing or not a { } block.`);
}
function list(v: unknown, what: string, max = 40): unknown[] {
  if (v === undefined) return [];
  if (!Array.isArray(v)) return fail(`${what} should be a [ ] list.`);
  return v.length > max ? fail(`${what} has too many entries (most is ${max}).`) : v;
}
function text(v: unknown, what: string, max = 200): string {
  return typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : fail(`${what} should be a short text.`);
}
function num(v: unknown, what: string, max: number): number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= max ? v : fail(`${what} should be a number from 0 to ${max}.`);
}
function range(v: unknown, what: string, max: number): Range {
  const a = list(v, what);
  if (a.length !== 2) fail(`${what} should be two numbers, like [30, 40].`);
  const lo = num(a[0], what, max);
  const hi = num(a[1], what, max);
  return lo <= hi ? [lo, hi] : fail(`${what}: the first number should be the smaller one.`);
}
const words = (v: unknown, what: string) => list(v, what).map((w) => text(w, what, 60));

function portion(v: unknown, what: string): Portion {
  const o = obj(v, what);
  const name = text(o.name, `${what} name`, 120);
  return {
    name,
    protein: num(o.protein ?? 0, `${name} protein`, 150),
    ...(o.kcal === undefined ? {} : { kcal: num(o.kcal, `${name} kcal`, 3000) }),
    ...(o.fibre === undefined ? {} : { fibre: num(o.fibre, `${name} fibre`, 100) }),
    items: words(o.items, `${name} items`),
    cook: o.cook !== false,
    unlessDish: words(o.unlessDish, `${name} unlessDish`),
  };
}
function fixed(v: unknown, what: string): FixedPortion {
  const slot = obj(v, what).slot as AddSlot;
  if (!ADD_SLOTS.includes(slot)) fail(`${what}: slot should be one of ${ADD_SLOTS.join(', ')}.`);
  return { ...portion(v, what), slot };
}

/** Straight quotes and no ``` fence, in case the text went through Notes or a chat app. */
function parseJson(raw: string): unknown {
  const body = raw.trim().replace(/^```[a-z]*\s*/i, '').replace(/```$/, '').trim();
  try { return JSON.parse(body); } catch { /* try again with curly quotes straightened */ }
  try { return JSON.parse(body.replace(/[\u201C\u201D]/g, '"').replace(/\u00A0/g, ' ')); } catch {
    return fail("This isn't a complete plan. Copy the whole block, from the first { to the last }.");
  }
}

function build(raw: string): MealRules {
  if (raw.length > MAX_TEXT) fail('This text is too long to be a plan.');
  const o = obj(parseJson(raw), 'The plan');
  if (o.rasoiPlan !== 1) fail('This doesn\'t look like a Rasoi plan ("rasoiPlan": 1 is missing).');

  const dayTypes: Record<string, DayType> = {};
  const rawTypes = Object.entries(obj(o.dayTypes, 'dayTypes'));
  if (rawTypes.length === 0 || rawTypes.length > 12) fail('dayTypes should have 1 to 12 entries.');
  for (const [key, v] of rawTypes) {
    if (!/^[a-z][a-z0-9_]{0,20}$/i.test(key) || key === 'constructor') fail(`"${key.slice(0, 30)}" isn't a usable day type name.`);
    const d = obj(v, `Day type ${key}`);
    dayTypes[key] = {
      label: text(d.label, `${key} label`, 40),
      protein: range(d.protein, `${key} protein`, 400),
      ...(d.kcal === undefined ? {} : { kcal: range(d.kcal, `${key} kcal`, 8000) }),
      ...(d.fibre === undefined ? {} : { fibre: range(d.fibre, `${key} fibre`, 200) }),
      ...(d.note === undefined ? {} : { note: text(d.note, `${key} note`, 300) }),
      ...(d.mealAfter === undefined ? {} : { mealAfter: SLOTS.includes(d.mealAfter as Slot) ? (d.mealAfter as Slot) : fail(`${key} mealAfter should be breakfast, lunch or dinner.`) }),
      add: list(d.add, `${key} add`, 10).map((p) => fixed(p, `${key} add`)),
    };
  }
  const type = (v: unknown, what: string): string =>
    typeof v === 'string' && own(dayTypes, v) ? v : fail(`${what} should be one of: ${Object.keys(dayTypes).join(', ')}.`);

  const rawWeek = obj(o.week, 'week');
  const week = {} as Record<Weekday, string>;
  for (const d of WEEKDAYS) week[d] = type(rawWeek[d], `week ${d}`);

  const rawSessions = o.sessions === undefined ? {} : obj(o.sessions, 'sessions');
  const sessions: MealRules['sessions'] = {};
  for (const d of WEEKDAYS) if (rawSessions[d] !== undefined) sessions[d] = text(rawSessions[d], `sessions ${d}`, 120);

  const mealProtein: MealRules['mealProtein'] = {};
  const portions: MealRules['portions'] = {};
  const rawRanges = o.mealProtein === undefined ? {} : obj(o.mealProtein, 'mealProtein');
  const rawPortions = o.portions === undefined ? {} : obj(o.portions, 'portions');
  for (const m of MEALS) {
    if (rawRanges[m] !== undefined) mealProtein[m] = range(rawRanges[m], `${m} protein`, 200);
    portions[m] = list(rawPortions[m], `${m} portions`, 8).map((p) => portion(p, `${m} portion`));
  }

  const pre = o.preGym === undefined ? null : obj(o.preGym, 'preGym');
  return {
    name: text(o.name, 'name', 60),
    dayTypes,
    week,
    sessions,
    avoid: list(o.avoid, 'avoid', 20).map((v) => {
      const a = obj(v, 'An avoid rule');
      const days = list(a.days, 'avoid days', 7).map((d) => (WEEKDAYS.includes(d as Weekday) ? (d as Weekday) : fail('avoid days should be like "tue".')));
      const w = words(a.words, 'avoid words');
      if (w.length === 0) fail('An avoid rule has no words.');
      return { words: w, days, where: a.where === 'name' ? 'name' as const : 'any' as const };
    }),
    mealProtein,
    portions,
    always: list(o.always, 'always', 10).map((p) => fixed(p, 'always')),
    preGym: pre && {
      dayTypes: list(pre.dayTypes, 'preGym dayTypes', 12).map((t) => type(t, 'preGym dayTypes')),
      options: list(pre.options, 'preGym options', 10).map((p) => portion(p, 'preGym option')),
    },
    notes: list(o.notes, 'notes', 10).map((n) => text(n, 'notes', 300)),
  };
}

export function parseMealRules(raw: string): { rules: MealRules } | { error: string } {
  try {
    return { rules: build(raw) };
  } catch (e) {
    if (e instanceof RulesError) return { error: e.message };
    throw e;
  }
}

/* ---------------- Using the rules ---------------- */

/** Weekday of a local YYYY-MM-DD key. */
export function weekdayOf(key: string): Weekday {
  const [y, m, d] = key.split('-').map(Number);
  return WEEKDAYS[new Date(y, m - 1, d).getDay()];
}

/** The day type for a date: one you picked for that date, else the weekly plan's. */
export function dayTypeFor(rules: MealRules, key: string, chosen?: Record<string, string>): string {
  const c = chosen?.[key];
  return c && own(rules.dayTypes, c) ? c : rules.week[weekdayOf(key)];
}

function hasWord(haystack: string, word: string): boolean {
  const esc = word.trim().toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/s$/, '');
  return new RegExp(`(^|[^a-z])${esc}s?([^a-z]|$)`, 'i').test(haystack);
}

/** True when the rules say not to eat this on that date. */
export function isAvoided(rules: MealRules, key: string, name: string, ingredients: string[] = []): boolean {
  const day = weekdayOf(key);
  return rules.avoid.some((r) => (r.days.length === 0 || r.days.includes(day))
    && r.words.some((w) => hasWord(name, w) || (r.where === 'any' && ingredients.some((i) => hasWord(i, w)))));
}

/** The workout for a date, unless you chose a different type of day for it. */
export function sessionFor(rules: MealRules, key: string, typeKey: string): string | undefined {
  return typeKey === rules.week[weekdayOf(key)] ? rules.sessions?.[weekdayOf(key)] : undefined;
}

/** What you have every day, plan or no plan. */
export interface Daily {
  /** grams of protein from a protein shake, counted at breakfast; 0 = none */
  powder?: number;
  /** a side salad with lunch and dinner */
  salad?: boolean;
  /** salads you changed (see domain/salads.ts) */
  saladPicks?: Record<string, number>;
  /** extras added to a date (see domain/extras.ts) */
  extras?: Record<string, string[]>;
}

export const SHAKE = 'Protein shake';

/** Foods added every day even without a plan: a shake you make yourself, salad the cook makes. */
export function dailyPortions(
  daily: Daily, key: string, meals: Record<Slot, Meal>, allowed: (name: string, items: string[]) => boolean = () => true,
): Record<AddSlot, Portion[]> {
  const salad = (slot: 'lunch' | 'dinner'): Portion[] => {
    if (!daily.salad || hasWord(meals[slot].name, 'salad')) return [];
    const t = saladFor(dayNumber(key), slot, daily.saladPicks?.[saladKey(key, slot)], (x) => allowed(x.name, x.items));
    return t ? [{ name: t.name, protein: t.protein, fibre: t.fibre, items: t.items, cook: true, unlessDish: [] }] : [];
  };
  const shake: Portion[] = daily.powder
    ? [{ name: SHAKE, protein: daily.powder, fibre: 0, items: [], cook: false, unlessDish: [] }] : [];
  const extras: Portion[] = EXTRAS.filter((x) => daily.extras?.[key]?.includes(x.name) && allowed(x.name, x.items))
    .map((x) => ({ name: x.name, protein: x.protein, fibre: x.fibre, items: x.items, cook: true, unlessDish: [] }));
  return { breakfast: shake, lunch: salad('lunch'), dinner: salad('dinner'), snack: extras, preGym: [] };
}

/** True for the shake, a side salad or an extra, which have their own cards. */
export function isDailyPortion(p: Portion): boolean {
  return p.name === SHAKE || SALADS.some((x) => x.name === p.name) || EXTRAS.some((x) => x.name === p.name);
}

/** A plan's own shake, left out when the daily powder is already counted. */
const isPowder = (p: Portion) => /\bwhey\b|protein (powder|shake)/i.test(p.name);

export interface DayRules {
  typeKey: string;
  type: DayType;
  /** What to add, per meal. */
  add: Record<AddSlot, Portion[]>;
  /** Dishes plus everything added. */
  protein: number;
  mealProtein: Record<Slot, number>;
}

const sum = (ps: Portion[]) => ps.reduce((n, p) => n + p.protein, 0);
const outside = (v: number, r?: Range) => (!r ? 0 : v < r[0] ? r[0] - v : v > r[1] ? v - r[1] : 0);

/** No portion, one portion, or two different ones. */
function combos(ps: Portion[]): Portion[][] {
  const out: Portion[][] = [[]];
  ps.forEach((a, i) => { out.push([a]); ps.slice(i + 1).forEach((b) => out.push([a, b])); });
  return out;
}

function dayNumber(key: string): number {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

/**
 * Work out a day: its type, and the portions to add. The whole day's protein range comes
 * first, then each meal's. The same day always gives the same answer; equally good choices
 * take turns from day to day.
 */
export function applyDayRules(rules: MealRules, key: string, meals: Record<Slot, Meal>, chosen?: Record<string, string>, daily: Daily = {}): DayRules {
  const typeKey = dayTypeFor(rules, key, chosen);
  const type = rules.dayTypes[typeKey];
  const turn = dayNumber(key);
  const dishName = (slot: AddSlot) => (slot === 'snack' || slot === 'preGym' ? '' : meals[slot].name);
  const fits = (p: Portion, slot: AddSlot) =>
    !(daily.powder && isPowder(p)) && !(daily.salad && /^salad$/i.test(p.name)) && !isRemovedDish(p.name) && !isAvoided(rules, key, p.name, p.items) && !p.unlessDish.some((w) => hasWord(dishName(slot), w));

  const add: Record<AddSlot, Portion[]> = { breakfast: [], lunch: [], dinner: [], snack: [], preGym: [] };
  for (const f of [...rules.always, ...type.add]) if (fits(f, f.slot)) add[f.slot].push(f);
  const everyDay = dailyPortions(daily, key, meals, (n, items) => !isAvoided(rules, key, n, items));
  (['breakfast', 'lunch', 'dinner', 'snack'] as const).forEach((slot) => add[slot].unshift(...everyDay[slot]));
  if (rules.preGym?.dayTypes.includes(typeKey)) {
    const ok = rules.preGym.options.filter((p) => fits(p, 'preGym'));
    if (ok.length) add.preGym.push(ok[turn % ok.length]);
  }

  const base = (m: Slot | 'snack') => (m === 'snack' ? 0 : meals[m].p) + sum(add[m]);
  const options = MEALS.map((m) => {
    const all = combos((rules.portions[m] ?? []).filter((p) => fits(p, m)))
      .filter((c) => m !== 'snack' || c.length < 2)
      .map((c, i, arr) => {
        const protein = base(m) + sum(c);
        return { c, protein, cost: outside(protein, rules.mealProtein[m]) * 3 + c.length * 0.5 + ((i + turn) % arr.length) * 0.001 };
      });
    // The best few for each meal are plenty to balance the day, and keep this quick.
    return all.sort((a, b) => a.cost - b.cost).slice(0, 12);
  });
  const extra = sum(add.preGym);

  let best = options.map((o) => o[0]);
  let bestCost = Infinity;
  for (const a of options[0]) for (const b of options[1]) for (const c of options[2]) for (const d of options[3]) {
    const total = extra + a.protein + b.protein + c.protein + d.protein;
    const cost = outside(total, type.protein) * 1000 + a.cost + b.cost + c.cost + d.cost;
    if (cost < bestCost) { bestCost = cost; best = [a, b, c, d]; }
  }
  MEALS.forEach((m, i) => add[m].push(...best[i].c));

  return {
    typeKey,
    type,
    add,
    protein: Math.round(extra + best.reduce((n, o) => n + o.protein, 0)),
    mealProtein: { breakfast: best[0].protein, lunch: best[1].protein, dinner: best[2].protein },
  };
}
