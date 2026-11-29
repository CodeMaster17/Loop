import type { Meal, Slot, Store } from '../../types';
import { dailyOf, dayAdds, dayRules, proteinGoal, setActiveDaily, setActiveRules } from '../../lib/activeRules';
import { addDays, dkey } from '../../lib/date';
import { pick, weekIngredients } from '../../lib/plan';
import { defaultPrefs, seedDayFromPrefs } from '../../lib/prefs';
import { followRules, upgradeTarget } from '../../lib/replan';
import { setAddedDishNames } from '../../lib/rotation';
import { buildCookMessage } from '../cookMessage';
import { saladKey, SALADS } from '../salads';
import { applyDayRules, isAvoided, type MealRules, parseMealRules, sessionFor, weekdayOf } from '../mealRules';

// Made-up rules, not anyone's real plan.
const SAMPLE = {
  rasoiPlan: 1, name: 'Sample',
  dayTypes: {
    easy: { label: 'Easy', protein: [90, 100], kcal: [1800, 1900] },
    hard: { label: 'Hard', protein: [100, 110], add: [{ slot: 'lunch', name: '1 extra roti', protein: 3, items: ['atta'] }] },
  },
  week: { sun: 'easy', mon: 'hard', tue: 'easy', wed: 'hard', thu: 'easy', fri: 'hard', sat: 'easy' },
  avoid: [{ words: ['curd', 'raita'], where: 'name' }, { words: ['chicken', 'eggs'], days: ['mon'] }],
  mealProtein: { breakfast: [25, 35], lunch: [30, 40], dinner: [25, 35], snack: [5, 10] },
  portions: {
    breakfast: [{ name: '2 eggs', protein: 12, items: ['eggs'] }, { name: 'Shake', protein: 20, items: ['milk'], cook: false }],
    lunch: [{ name: 'Chicken', protein: 25, items: ['chicken'] }, { name: 'Soya', protein: 22, items: ['soya chunks'] }],
    dinner: [{ name: 'Paneer', protein: 15, items: ['paneer'] }, { name: 'Tofu', protein: 13, items: ['tofu'] }],
    snack: [{ name: 'Roasted chana', protein: 8, items: ['roasted chana'] }],
  },
  always: [{ slot: 'lunch', name: 'Salad', items: ['cucumber'], unlessDish: ['salad'] }],
  preGym: { dayTypes: ['hard'], options: [{ name: 'Toast', protein: 2, items: ['bread'], cook: false }] },
};
const read = (o: unknown): MealRules => {
  const r = parseMealRules(JSON.stringify(o));
  if ('error' in r) throw new Error(r.error);
  return r.rules;
};
const err = (o: unknown) => { const r = parseMealRules(typeof o === 'string' ? o : JSON.stringify(o)); return 'error' in r ? r.error : null; };
const meal = (name: string, p: number, i: string[] = []): Meal => ({ name, p, v: true, i });
const DAY: Record<Slot, Meal> = { breakfast: meal('Upma', 8), lunch: meal('Lemon Rice', 10), dinner: meal('Uttapam', 10) };
const MON = '2026-11-30';
const TUE = '2026-12-01';

afterEach(() => { setActiveDaily({}); setActiveRules(null); setAddedDishNames([]); });

describe('parseMealRules', () => {
  it('reads a plan, also from a code block or with curly quotes', () => {
    expect(read(SAMPLE).name).toBe('Sample');
    const body = JSON.stringify(SAMPLE);
    expect('rules' in parseMealRules('```json\n' + body + '\n```')).toBe(true);
    expect('rules' in parseMealRules(body.replace(/"([^"]*)"/g, '“$1”'))).toBe(true);
  });

  it.each([
    ['half a paste', '{"rasoiPlan": 1,', /whole block/],
    ['something else', { hello: 1 }, /Rasoi plan/],
    ['an unknown day type', { ...SAMPLE, week: { ...SAMPLE.week, tue: 'nope' } }, /week tue/],
    ['an inherited property as a day type', { ...SAMPLE, week: { ...SAMPLE.week, tue: 'toString' } }, /week tue/],
    ['a missing weekday', { ...SAMPLE, week: { mon: 'easy' } }, /week sun/],
    ['a backwards range', { ...SAMPLE, mealProtein: { lunch: [40, 30] } }, /smaller/],
    ['text where a number goes', { ...SAMPLE, portions: { lunch: [{ name: 'X', protein: 'lots' }] } }, /X protein/],
    ['a wrong weekday', { ...SAMPLE, avoid: [{ words: ['x'], days: ['tuesday'] }] }, /avoid days/],
    ['a list that is too long', { ...SAMPLE, portions: { lunch: Array(9).fill({ name: 'X' }) } }, /too many/],
  ])('refuses %s with a readable reason', (_n, input, re) => expect(err(input)).toMatch(re as RegExp));
});

describe('avoiding foods', () => {
  const r = read(SAMPLE);
  it('matches whole words, by day, in names or ingredients', () => {
    expect(weekdayOf(MON)).toBe('mon');
    expect(isAvoided(r, MON, 'Egg Curry + Rice', ['eggs'])).toBe(true);
    expect(isAvoided(r, TUE, 'Egg Curry + Rice', ['eggs'])).toBe(false);
    expect(isAvoided(r, MON, 'Baingan Bharta', ['eggplant'])).toBe(false);
    expect(isAvoided(r, TUE, 'Curd Rice', ['curd'])).toBe(true);
    expect(isAvoided(r, TUE, 'Kadhi Chawal', ['curd'])).toBe(false); // curd cooked in, name rule only
  });

  it('never plans an avoided dish, even from ADDED dishes or onboarding picks', () => {
    setActiveRules(r);
    setAddedDishNames(['Egg Bhurji + 2 Roti', 'Boiled Eggs + Toast (3)', 'Moong Dal Khichdi + curd']);
    const prefs = { ...defaultPrefs(), menu: { breakfast: [], lunch: [], snacks: [], dinner: ['Moong Dal Khichdi + curd'] } };
    for (let n = 0; n < 200; n++) {
      for (const slot of ['breakfast', 'lunch', 'dinner'] as Slot[]) {
        const m = pick(slot, n % 2 ? 'both' : 'nonveg', [], MON);
        expect(isAvoided(r, MON, m.name, m.i)).toBe(false);
      }
      expect(seedDayFromPrefs(prefs, 'both', MON).dinner.name).not.toBe('Moong Dal Khichdi + curd');
    }
  });

  it('still plans something when the rules rule everything out', () => {
    setActiveRules(read({ ...SAMPLE, avoid: [{ words: ['rice', 'atta', 'onion', 'curd', 'paneer', 'milk', 'sooji', 'oats', 'eggs', 'dosa', 'batter', 'potato', 'besan', 'dal', 'vegetables', 'tomato'] }] }));
    for (const slot of ['breakfast', 'lunch', 'dinner'] as Slot[]) expect(pick(slot, 'both', [], MON).name).toBeTruthy();
  });

  it('changes only the meals that break the rules', () => {
    setActiveRules(r);
    const today = new Date(2026, 10, 30);
    const keep = meal('Lemon Rice', 7, ['rice']);
    const s = { settings: { diet: 'both' }, plan: {} } as unknown as Store;
    s.plan[MON] = { breakfast: meal('Egg Bhurji + 2 Roti', 21, ['eggs']), lunch: keep, dinner: meal('Veg Pulao + Raita', 11) };
    s.plan[TUE] = { breakfast: meal('Egg Bhurji + 2 Roti', 21, ['eggs']), lunch: keep, dinner: keep };
    expect(followRules(s, today)).toBe(2);
    expect(s.plan[MON].lunch).toBe(keep);
    expect(s.plan[TUE].breakfast.name).toBe('Egg Bhurji + 2 Roti');
    expect(followRules(s, today)).toBe(0);
  });
});

describe('portions', () => {
  const r = read(SAMPLE);
  it('brings the day into its protein range, following the avoid rules', () => {
    const mon = applyDayRules(r, MON, DAY);
    expect(mon.typeKey).toBe('hard');
    expect(mon.protein).toBeGreaterThanOrEqual(100);
    expect(mon.protein).toBeLessThanOrEqual(110);
    const names = Object.values(mon.add).flat().map((x) => x.name);
    expect(names).toEqual(expect.arrayContaining(['1 extra roti', 'Toast', 'Salad', 'Soya']));
    expect(names).not.toContain('Chicken');
    expect(names).not.toContain('2 eggs');
  });

  it('adds up to exactly what it shows, and is the same every time', () => {
    const a = applyDayRules(r, TUE, DAY);
    const total = 8 + 10 + 10 + Object.values(a.add).flat().reduce((n, x) => n + x.protein, 0);
    expect(a.protein).toBe(total);
    expect(applyDayRules(r, TUE, DAY)).toEqual(a);
  });

  it('adds less to a dish that already has plenty', () => {
    const rich = applyDayRules(r, TUE, { ...DAY, lunch: meal('Chicken Curry', 34, ['chicken']) });
    expect(rich.add.lunch.map((x) => x.name)).toEqual(['Salad']);
  });

  it('skips salad when the dish has it, and follows a day type chosen for one date', () => {
    const d = applyDayRules(r, TUE, { ...DAY, lunch: meal('Rajma + salad', 16) }, { [TUE]: 'hard', [MON]: 'gone' });
    expect(d.typeKey).toBe('hard');
    expect(d.add.lunch.map((x) => x.name)).not.toContain('Salad');
    expect(applyDayRules(r, MON, DAY, { [MON]: 'gone' }).typeKey).toBe('hard');
  });

  it('puts added foods on the grocery list, and nothing when there are no rules', () => {
    const today = new Date();
    const plan = { [dkey(today)]: DAY, [dkey(addDays(today, 9))]: DAY };
    expect(weekIngredients(plan)).toEqual({});
    setActiveRules(r);
    const day = dayRules(dkey(today), DAY);
    const want = new Set(Object.values(day!.add).flat().flatMap((x) => x.items));
    expect(new Set(Object.keys(weekIngredients(plan)))).toEqual(want);
  });
});

it('cook message lists what to add, without changing messages that have no plan', () => {
  const input = {
    dayLabel: 'Today', dateSub: '30 Nov', cookName: '', lang: 'english' as const, part: 'all' as const, emoji: false, videos: {},
    meals: { breakfast: 'Poha', lunch: 'Lemon Rice', dinner: 'Uttapam' },
  };
  const m = buildCookMessage({ ...input, add: { lunch: ['Soya', 'Salad'], snack: ['Roasted chana'], preGym: [] } }).split('\n');
  expect(m).toContain('Lunch: Lemon Rice (+ Soya, Salad)');
  expect(m).toContain('Snack: Roasted chana');
  expect(m.some((l) => l.startsWith('Before gym'))).toBe(false);
  expect(buildCookMessage({ ...input, add: {} })).toBe(buildCookMessage(input));
});

it('leaves removed dishes out of a plan that was pasted before they were removed', () => {
  const old = read({ ...SAMPLE, preGym: { dayTypes: ['hard'], options: [{ name: 'Small bowl of poha', protein: 4, items: ['poha'] }] } });
  expect(applyDayRules(old, MON, DAY).add.preGym).toEqual([]);
});

it('shows the workout planned for the day, not when another type was chosen', () => {
  const r = read({ ...SAMPLE, sessions: { mon: 'Sample lift' } });
  expect(sessionFor(r, MON, 'hard')).toBe('Sample lift');
  expect(sessionFor(r, MON, 'easy')).toBeUndefined();
  expect(sessionFor(r, TUE, 'easy')).toBeUndefined();
  const saved = JSON.parse(JSON.stringify(read(SAMPLE))); // a plan saved before workouts existed
  delete saved.sessions;
  expect(sessionFor(saved, MON, 'hard')).toBeUndefined();
  expect(err({ ...SAMPLE, dayTypes: { ...SAMPLE.dayTypes, hard: { ...SAMPLE.dayTypes.hard, mealAfter: 'tea' } } })).toMatch(/mealAfter/);
});

describe('daily protein powder', () => {
  const powderOf = (d: ReturnType<typeof applyDayRules>) => Object.values(d.add).flat().filter((x) => /powder|whey|shake/i.test(x.name)).map((x) => [x.name, x.protein]);
  it('is counted once every day, whatever the day type, and is in the total', () => {
    for (const [k, c] of [[MON, {}], [TUE, {}], [TUE, { [TUE]: 'hard' }]] as const) {
      const d = applyDayRules(read(SAMPLE), k, DAY, c, { powder: 30 });
      expect(d.add.breakfast[0]).toMatchObject({ name: 'Protein shake', protein: 30, cook: false });
      expect(d.protein).toBe(28 + Object.values(d.add).flat().reduce((n, x) => n + x.protein, 0));
    }
  });

  it("replaces a plan's own whey, so it is never counted twice", () => {
    const whey = { name: 'Whey in milk', protein: 30, items: ['milk'] };
    const plan = read({ ...SAMPLE, portions: { ...SAMPLE.portions, breakfast: [whey] }, always: [{ ...whey, slot: 'snack', name: 'Protein shake' }] });
    for (const k of [MON, TUE]) expect(powderOf(applyDayRules(plan, k, DAY, {}, { powder: 30 }))).toEqual([['Protein shake', 30]]);
    expect(powderOf(applyDayRules(plan, TUE, DAY, {}, { powder: 0 })).map(([n]) => n)).toContain('Protein shake');
  });

  it('adds nothing to the grocery list or the cook, and switches off', () => {
    setActiveRules(read(SAMPLE));
    setActiveDaily({ powder: 30 });
    expect(dayRules(MON, DAY)!.add.breakfast[0].items).toEqual([]);
    setActiveDaily({ powder: 0 });
    expect(powderOf(dayRules(MON, DAY)!).map(([n]) => n)).not.toContain('Protein shake');
    setActiveDaily(dailyOf({}));
    expect(powderOf(dayRules(MON, DAY)!)).toContainEqual(['Protein shake', 30]);
  });
});

describe('daily salad', () => {
  const salads = (a: Record<string, { name: string }[]>) => Object.entries(a).flatMap(([slot, ps]) => ps.filter((x) => /salad/i.test(x.name)).map((x) => `${slot}: ${x.name}`));
  it('gives lunch and dinner different types, and every type gets a turn', () => {
    setActiveDaily(dailyOf({}));
    const seen = new Set<string>();
    for (let i = 0; i < SALADS.length; i++) {
      const a = dayAdds(dkey(addDays(new Date(2026, 10, 30), i)), DAY);
      expect(a.lunch[0].name).not.toBe(a.dinner[0].name);
      seen.add(a.lunch[0].name);
    }
    expect(seen.size).toBe(SALADS.length);
  });

  it('changes only the meal you tap, through every type and back', () => {
    const at = (n: number) => { setActiveDaily({ ...dailyOf({}), saladPicks: { [saladKey(MON, 'lunch')]: n } }); return dayAdds(MON, DAY); };
    expect(new Set(SALADS.map((_, n) => at(n).lunch[0].name)).size).toBe(SALADS.length);
    expect(at(SALADS.length)).toEqual(at(0));
    expect(at(3).dinner).toEqual(at(0).dinner);
  });

  it('goes to groceries and the cook, and is skipped for a dish that has salad', () => {
    setActiveDaily(dailyOf({}));
    const a = dayAdds(MON, { ...DAY, dinner: meal('Grilled Chicken + Salad', 36) });
    expect(a.dinner).toEqual([]);
    expect(Object.keys(weekIngredients({ [dkey(new Date())]: DAY })).sort())
      .toEqual([...new Set(Object.values(dayAdds(dkey(new Date()), DAY)).flat().flatMap((x) => x.items))].sort());
    const add = Object.fromEntries(Object.entries(a).map(([k, ps]) => [k, ps.filter((x) => x.cook).map((x) => x.name)]));
    const m = buildCookMessage({ dayLabel: 'Today', dateSub: '30 Nov', cookName: '', lang: 'english', part: 'all', emoji: false, videos: {}, meals: { breakfast: 'Upma', lunch: 'Lemon Rice', dinner: 'Grilled Chicken + Salad' }, add });
    expect(m).toContain(`Lunch: Lemon Rice (+ ${a.lunch[0].name})`);
    expect(m).not.toMatch(/shake/i);
    setActiveDaily(dailyOf({ salad: false, powder: 0 }));
    expect(salads(dayAdds(MON, DAY))).toEqual([]);
  });

  it("takes the place of a plan's plain salad, and only uses types without avoided foods", () => {
    expect(salads(applyDayRules(read(SAMPLE), TUE, DAY, {}, { salad: true }).add)).toHaveLength(2);
    const r = read({ ...SAMPLE, avoid: [{ words: ['cucumber'] }, { words: ['onion'] }, { words: ['tomato'] }] });
    for (let i = 0; i < 8; i++) {
      const d = applyDayRules(r, dkey(addDays(new Date(2026, 10, 30), i)), DAY, {}, { salad: true });
      expect(salads(d.add)).toEqual(['lunch: Carrot capsicum salad', 'dinner: Carrot capsicum salad']);
    }
    const none = read({ ...SAMPLE, avoid: [{ words: ['salad'] }] });
    expect(salads(applyDayRules(none, TUE, DAY, {}, { salad: true }).add)).toEqual([]);
  });

  it('is counted in the day', () => {
    const d = applyDayRules(read(SAMPLE), TUE, DAY, {}, { salad: true, powder: 30 });
    expect(d.protein).toBe(28 + Object.values(d.add).flat().reduce((n, x) => n + x.protein, 0));
  });
});

describe('daily target', () => {
  const st = (settings: object) => ({ settings } as unknown as Store);
  it('moves the old 60 g default to 130–140 once, and keeps any target you chose', () => {
    const old = st({ protein: 60 });
    expect(upgradeTarget(old)).toBe(true);
    expect(proteinGoal(old.settings)).toEqual([130, 140]);
    expect(upgradeTarget(old)).toBe(false);
    for (const s of [st({ protein: 90 }), st({ protein: 60, proteinMax: 60 })]) {
      const before = JSON.stringify(s);
      expect(upgradeTarget(s)).toBe(false);
      expect(JSON.stringify(s)).toBe(before);
    }
    expect(proteinGoal({ protein: 90 })).toEqual([90, 90]);
  });
});
