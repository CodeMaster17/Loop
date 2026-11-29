import type { Meal, Store } from '../../types';
import { setActiveRules } from '../../lib/activeRules';
import { followRules, upgradePlan, PLAN_VERSION } from '../../lib/replan';
import { buildOrderMessage, canTick, dayLabel, madeKey, orderedKey, shiftKey, snapshot, tickedCount, usedInWeek, weekKeys, weekStart } from '../made';
import { parseMealRules } from '../mealRules';

const meal = (name: string, i: string[]): Meal => ({ name, p: 10, v: true, i });
const MON = '2026-11-30';

describe('weeks run Monday to Sunday', () => {
  it.each([['2026-11-30', MON], ['2026-12-03', MON], ['2026-12-06', MON], ['2026-12-07', '2026-12-07'], ['2027-01-01', '2026-12-28'], ['2028-02-29', '2028-02-28']])('%s is in the week of %s', (k, m) => expect(weekStart(k)).toBe(m));
  it('has seven days and ends on a Sunday, across months, years and clock changes', () => {
    for (const k of [MON, '2026-12-28', '2026-03-23', '2026-10-26']) {
      const w = weekKeys(weekStart(k));
      expect(new Set(w).size).toBe(7);
      expect(dayLabel(w[0])).toMatch(/^Mon/);
      expect(dayLabel(w[6])).toMatch(/^Sun/);
      expect(shiftKey(w[6], 1)).toBe(weekKeys(shiftKey(w[0], 7))[0]);
    }
  });
  it('only lets today and earlier be ticked', () => {
    expect([canTick('2026-11-29', MON), canTick(MON, MON), canTick('2026-12-01', MON)]).toEqual([true, true, false]);
  });
});

describe('what a week used', () => {
  const made = {
    [madeKey(MON, 'breakfast')]: snapshot(meal('Idli', ['idli batter', 'coconut']), []),
    [madeKey('2026-12-06', 'dinner')]: snapshot(meal('Bhindi', ['okra', 'Atta', 'onion']), [{ items: ['onion', 'lemon'] }]),
    [madeKey('2026-12-07', 'lunch')]: snapshot(meal('Rajma', ['rajma']), []),
    [madeKey('2026-11-29', 'lunch')]: snapshot(meal('Poha', ['paneer']), []),
  };
  it('counts only ticked meals from Monday to Sunday, each ingredient once per meal', () => {
    expect(usedInWeek(made, MON)).toEqual({ 'idli batter': 1, coconut: 1, okra: 1, atta: 1, onion: 1, lemon: 1 });
    expect(tickedCount(made, MON)).toBe(2);
    expect(usedInWeek(made, '2026-12-07')).toEqual({ rajma: 1 });
    expect(usedInWeek(undefined, MON)).toEqual({});
  });
  it('treats different names for one ingredient as the same', () => {
    expect(snapshot(meal('X', ['Wheat Flour (Atta)', 'atta', ' Onion ']), []).items).toEqual(['atta', 'onion']);
  });
  it('does not change when the dish changes later', () => {
    const m = meal('Idli', ['idli batter']);
    const s = snapshot(m, []);
    m.i.push('paneer');
    expect(s.items).toEqual(['idli batter']);
  });
  it('writes the order without what is already ordered, per week', () => {
    const done: Record<string, boolean> = { [orderedKey(MON, 'onion')]: true, onion: true, [orderedKey('2026-12-07', 'okra')]: true };
    const text = buildOrderMessage(usedInWeek(made, MON), (i) => !!done[orderedKey(MON, i)]);
    expect(text).toContain('• Okra');
    expect(text).toContain('• Atta');
    expect(text).not.toContain('Onion');
    expect(text.indexOf('Okra')).toBeLessThan(text.indexOf('Staples'));
    expect(text.indexOf('Atta')).toBeGreaterThan(text.indexOf('Staples'));
  });
});

describe('a meal that was made stays', () => {
  const st = (): Store => ({
    settings: { cookName: '', cookNum: '', diet: 'both', protein: 130, proteinMax: 140, lang: 'english', reminder: false },
    plan: { [MON]: { breakfast: meal('Poha', ['poha']), lunch: meal('Curd Rice', ['curd']), dinner: meal('Upma', ['sooji']) } },
    done: {}, cur: MON, seeded: false, onboarded: true, planVersion: PLAN_VERSION,
    made: { [madeKey(MON, 'breakfast')]: { name: 'Poha', items: ['poha'] } },
    prefs: { authMode: 'guest', cuisines: [], regions: [], pantry: {}, menu: { breakfast: [], lunch: [], snacks: [], dinner: [] } },
  });
  afterEach(() => setActiveRules(null));
  it('when a dish is removed from the app', () => {
    const s = st();
    upgradePlan(s, new Date(2026, 10, 30));
    expect(s.plan[MON].breakfast.name).toBe('Poha');
    expect(s.plan[MON].lunch.name).not.toBe('Curd Rice');
  });
  it('when a pasted plan would not allow it', () => {
    const week = Object.fromEntries(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((d) => [d, 'a']));
    const r = parseMealRules(JSON.stringify({ rasoiPlan: 1, name: 'S', week, dayTypes: { a: { label: 'A', protein: [1, 2] } }, avoid: [{ words: ['poha', 'upma'] }] }));
    if ('error' in r) throw new Error(r.error);
    setActiveRules(r.rules);
    const s = st();
    expect(followRules(s, new Date(2026, 10, 30))).toBe(1);
    expect(s.plan[MON].breakfast.name).toBe('Poha');
    expect(s.plan[MON].dinner.name).not.toBe('Upma');
  });
});
