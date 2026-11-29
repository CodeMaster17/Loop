import { isFishDish, isRemovedDish } from '../../domain/ingredients';
import { parseMealRules } from '../../domain/mealRules';
import type { Slot } from '../../types';
import { setActiveRules } from '../activeRules';
import { menuFor, pick } from '../plan';
import { setAddedDishNames } from '../rotation';

const SLOTS: Slot[] = ['breakfast', 'lunch', 'dinner'];
const MON = '2026-11-30';
const TUE = '2026-12-01';
afterEach(() => { setActiveRules(null); setAddedDishNames([]); });

it('offers every dish for the meal, even when only one is ADDED (where a random pick is stuck)', () => {
  const all = menuFor('breakfast', 'both').length;
  setAddedDishNames(['Upma']);
  expect(new Set(Array.from({ length: 30 }, () => pick('breakfast', 'both', ['Upma']).name))).toEqual(new Set(['Upma']));
  const list = menuFor('breakfast', 'both');
  expect(list).toHaveLength(all);
  expect(list[0]).toMatchObject({ name: 'Upma', added: true });
  expect(list.slice(1).every((m) => !m.added)).toBe(true);
});

it('marks nothing ADDED when nothing is, and sorts by protein', () => {
  const list = menuFor('lunch', 'both');
  expect(list.some((m) => m.added)).toBe(false);
  expect(list.map((m) => m.p)).toEqual(list.map((m) => m.p).sort((a, b) => b - a));
});

it('never offers fish, a removed dish, or the same dish twice, and follows the diet', () => {
  for (const s of SLOTS) {
    const list = menuFor(s, 'both');
    expect(list.some((m) => isFishDish(m.name, m.i) || isRemovedDish(m.name))).toBe(false);
    expect(new Set(list.map((m) => m.name)).size).toBe(list.length);
    expect(menuFor(s, 'veg').every((m) => m.v)).toBe(true);
  }
});

it('leaves out what a plan avoids on that date only', () => {
  const week = Object.fromEntries(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((d) => [d, 'a']));
  const r = parseMealRules(JSON.stringify({ rasoiPlan: 1, name: 'S', week, dayTypes: { a: { label: 'A', protein: [1, 2] } }, avoid: [{ words: ['egg'], days: ['tue'] }] }));
  if ('error' in r) throw new Error(r.error);
  setActiveRules(r.rules);
  const egg = (k: string) => menuFor('lunch', 'both', k).filter((m) => /egg/i.test(m.name)).length;
  expect([egg(TUE), egg(MON) > 0]).toEqual([0, true]);
});

it('gives copies, so a choice never changes the library', () => {
  menuFor('lunch', 'both')[0].i.push('zzz');
  expect(menuFor('lunch', 'both')[0].i).not.toContain('zzz');
});
