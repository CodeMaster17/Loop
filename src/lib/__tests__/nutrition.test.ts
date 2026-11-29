import { LIB } from '../../data';
import { DISHES } from '../../data/cuisines';
import { FIBRE_BY_DISH, FIBRE_PER_SERVING } from '../../data/fibre';
import { ingredientKey } from '../../domain/ingredients';
import { parseMealRules } from '../../domain/mealRules';
import { dishFibre, fibreText, mealFibre, sumFibre } from '../nutrition';

const ALL = [...LIB, ...DISHES];

it('has a figure for every ingredient of every dish', () => {
  const missing = new Set(ALL.filter((d) => FIBRE_BY_DISH[d.name.toLowerCase()] === undefined)
    .flatMap((d) => d.i.map(ingredientKey)).filter((i) => FIBRE_PER_SERVING[i] === undefined));
  expect([...missing]).toEqual([]);
});

it('only overrides dishes that exist', () => {
  const names = new Set(ALL.map((d) => d.name.toLowerCase()));
  expect(Object.keys(FIBRE_BY_DISH).filter((n) => !names.has(n))).toEqual([]);
});

it('gives every dish a believable amount', () => {
  for (const d of ALL) {
    expect(dishFibre(d.name)).toBeGreaterThanOrEqual(0);
    expect(dishFibre(d.name)).toBeLessThanOrEqual(16);
  }
  expect(dishFibre('Grilled Chicken + Salad')).toBeLessThan(2);
  expect(dishFibre('Rajma Chawal')).toBeGreaterThan(8);
});

it('adds up a meal and says when part of it is not known', () => {
  const soya = { fibre: 6.5 };
  expect(mealFibre({ name: 'X', i: ['rice'] }, [soya])).toEqual({ grams: 8.3, complete: true });
  const part = mealFibre(null, [soya, {}]);
  expect(part).toEqual({ grams: 6.5, complete: false });
  expect(fibreText(sumFibre([part, { grams: 2, complete: true }]))).toBe('~9 g+');
  expect(fibreText(mealFibre(null))).toBe('~0 g');
});

it('counts an ingredient named twice only once', () => {
  expect(dishFibre('X', ['atta', 'Wheat Flour (Atta)'])).toBe(6.8);
});

it('accepts fibre in a pasted plan, and older plans without it', () => {
  const week = Object.fromEntries(['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].map((d) => [d, 'a']));
  const plan = (p: object, d: object = {}) => parseMealRules(JSON.stringify({ rasoiPlan: 1, name: 'S', week, dayTypes: { a: { label: 'A', protein: [1, 2], ...d } }, portions: { lunch: [{ name: 'Y', protein: 1, ...p }] } }));
  const ok = plan({ fibre: 2.5 }, { fibre: [25, 35] });
  expect('rules' in ok && [ok.rules.portions.lunch![0].fibre, ok.rules.dayTypes.a.fibre]).toEqual([2.5, [25, 35]]);
  const old = plan({});
  expect('rules' in old && old.rules.portions.lunch![0].fibre).toBeUndefined();
  expect(plan({ fibre: 'lots' })).toEqual({ error: expect.stringMatching(/Y fibre/) });
});
