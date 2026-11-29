import { EXTRA_PHOTOS } from '../../design/ownDishPhotos';
import { dayAdds, dailyOf, setActiveDaily, setActiveRules } from '../../lib/activeRules';
import { dkey } from '../../lib/date';
import { weekIngredients } from '../../lib/plan';
import { EXTRAS } from '../extras';
import { groceryIconFor } from '../groceryIcons';
import { applyDayRules, isDailyPortion, parseMealRules } from '../mealRules';
import { soakTasks } from '../soak';

const meal = (name: string, p: number) => ({ name, p, v: true, i: [] as string[] });
const DAY = { breakfast: meal('Upma', 8), lunch: meal('Lemon Rice', 10), dinner: meal('Uttapam + Chutney', 10) };
const MON = '2026-11-30';
const TUE = '2026-12-01';
const CHANA = EXTRAS[0].name;
const on = (keys: string[]) => setActiveDaily({ ...dailyOf({ powder: 0, salad: false }), extras: Object.fromEntries(keys.map((k) => [k, [CHANA]])) });
afterEach(() => { setActiveDaily({}); setActiveRules(null); });

it('is off until you add it, and only on the day you add it to', () => {
  on([MON]);
  expect(dayAdds(MON, DAY).snack.map((x) => x.name)).toEqual([CHANA]);
  expect(dayAdds(TUE, DAY).snack).toEqual([]);
  setActiveDaily({ extras: { [MON]: ['No such extra'] } });
  expect(dayAdds(MON, DAY).snack).toEqual([]);
});

it('has a photo, a grocery icon, and its own card', () => {
  for (const x of EXTRAS) expect(EXTRA_PHOTOS[x.name]).toBeDefined();
  expect(groceryIconFor('kala chana')).toBe('chickpea');
  on([MON]);
  expect(isDailyPortion(dayAdds(MON, DAY).snack[0])).toBe(true);
});

it('is soaked the night before, only when added', () => {
  on([TUE]);
  expect(soakTasks(DAY, dayAdds(TUE, DAY))).toEqual([{ slot: 'snack', dish: CHANA, items: ['kala chana'] }]);
  expect(soakTasks(DAY, dayAdds(MON, DAY))).toEqual([]);
});

it('goes on the grocery list', () => {
  const today = dkey(new Date());
  on([today]);
  expect(Object.keys(weekIngredients({ [today]: DAY })).sort()).toEqual(['kala chana', 'onion', 'tomato']);
});

describe('with a plan', () => {
  const week = Object.fromEntries(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((d) => [d, 'a']));
  const plan = (more: object = {}) => {
    const r = parseMealRules(JSON.stringify({ rasoiPlan: 1, name: 'S', week, dayTypes: { a: { label: 'A', protein: [60, 70] } }, portions: { lunch: [{ name: 'Soya', protein: 22, items: [] }], dinner: [{ name: 'Paneer', protein: 18, items: [] }, { name: 'Tofu', protein: 9, items: [] }], snack: [{ name: 'Sprouts', protein: 9, items: [] }] }, ...more }));
    if ('error' in r) throw new Error(r.error);
    return r.rules;
  };
  it('is counted, and the plan adds less to stay in range', () => {
    const d = applyDayRules(plan(), MON, DAY, {}, { extras: { [MON]: [CHANA] } });
    expect(d.add.snack.map((x) => x.name)).toContain(CHANA);
    expect(d.protein).toBe(28 + Object.values(d.add).flat().reduce((n, x) => n + x.protein, 0));
    expect(d.protein).toBeGreaterThanOrEqual(60);
    expect(d.protein).toBeLessThanOrEqual(70);
  });
  it('is left out on a day the plan avoids it', () => {
    const r = plan({ avoid: [{ words: ['chana'], days: ['mon'] }] });
    const daily = { extras: { [MON]: [CHANA], [TUE]: [CHANA] } };
    expect(JSON.stringify(applyDayRules(r, MON, DAY, {}, daily).add)).not.toContain('chana');
    expect(JSON.stringify(applyDayRules(r, TUE, DAY, {}, daily).add)).toContain('chana');
  });
});
