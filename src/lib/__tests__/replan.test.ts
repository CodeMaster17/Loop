import { isFishDish, isRemovedDish } from '../../domain/ingredients';
import { addDays, dkey } from '../date';
import { PLAN_VERSION, upgradePlan } from '../replan';
import { isInRotation, setAddedDishNames } from '../rotation';
import type { DayPlan, Meal, Store } from '../../types';

const TODAY = new Date(2026, 10, 12);
const fish: Meal = { name: 'Fish Curry + Rice', p: 30, v: false, i: ['fish', 'rice'] };
const oats: Meal = { name: 'Masala Oats', p: 10, v: true, i: ['oats'] };

function store(plan: Record<string, DayPlan>, planVersion?: number): Store {
  return {
    settings: { cookName: '', cookNum: '', diet: 'both', protein: 60, lang: 'english', reminder: false },
    plan, done: {}, cur: dkey(TODAY), seeded: false, onboarded: true, planVersion,
    prefs: {
      authMode: 'guest', cuisines: [], regions: [], pantry: {},
      menu: { breakfast: [], lunch: ['Machha Besara + Rice', 'Chole + Rice'], snacks: [], dinner: ['Macha Jhola + Rice'] },
    },
  };
}

function allMeals(s: Store): Meal[] {
  return Object.values(s.plan).flatMap((d) => [d.breakfast, d.lunch, d.dinner]);
}

afterEach(() => setAddedDishNames([]));

describe('isFishDish', () => {
  it('catches fish by name (English and Odia) or ingredient, not mustard dishes', () => {
    expect(isFishDish('Machha Besara + Rice')).toBe(true);
    expect(isFishDish('Macha Jhola + Rice')).toBe(true);
    expect(isFishDish('Something', ['prawns'])).toBe(true);
    expect(isFishDish('Besara Mixed Veg + Roti', ['mixed vegetables', 'mustard'])).toBe(false);
  });
});

describe('upgradePlan', () => {
  it('re-plans the next 7 days once, with no fish, and drops fish from onboarding picks', () => {
    const s = store({ [dkey(TODAY)]: { breakfast: oats, lunch: fish, dinner: fish } });
    expect(upgradePlan(s, TODAY)).toBe(true);
    expect(s.planVersion).toBe(PLAN_VERSION);
    for (let i = 0; i < 7; i++) expect(s.plan[dkey(addDays(TODAY, i))]).toBeDefined();
    expect(allMeals(s).some((m) => isFishDish(m.name, m.i))).toBe(false);
    expect(s.prefs.menu.lunch).toEqual(['Chole + Rice']);
    expect(s.prefs.menu.dinner).toEqual([]);
  });

  it('does nothing on a later launch when the plan is already clean', () => {
    const s = store({ [dkey(TODAY)]: { breakfast: oats, lunch: oats, dinner: oats } }, PLAN_VERSION);
    expect(upgradePlan(s, TODAY)).toBe(false);
  });

  it('still replaces a fish meal found in an up-to-date plan', () => {
    const s = store({ [dkey(addDays(TODAY, -3))]: { breakfast: oats, lunch: fish, dinner: oats } }, PLAN_VERSION);
    expect(upgradePlan(s, TODAY)).toBe(true);
    expect(isFishDish(s.plan[dkey(addDays(TODAY, -3))].lunch.name)).toBe(false);
  });

  it('replaces only paratha and dalma meals, and drops them from onboarding picks', () => {
    const makhani: Meal = { name: 'Dal Makhani + Rice', p: 15, v: true, i: ['black dal', 'rice'] };
    const dalma: Meal = { name: 'Dalma + Rice', p: 16, v: true, i: ['toor dal', 'rice'] };
    const paratha: Meal = { name: 'Aloo Paratha + curd', p: 11, v: true, i: ['atta', 'potato', 'curd'] };
    const tomorrow = dkey(addDays(TODAY, 1));
    const s = store({
      [dkey(TODAY)]: { breakfast: paratha, lunch: dalma, dinner: makhani },
      [tomorrow]: { breakfast: oats, lunch: oats, dinner: dalma },
    }, PLAN_VERSION);
    s.prefs.menu.breakfast = ['Aloo Paratha + curd', 'Upma'];
    s.prefs.menu.dinner = ['Dalma + Rice'];
    expect(upgradePlan(s, TODAY)).toBe(true);
    expect(allMeals(s).some((m) => isRemovedDish(m.name))).toBe(false);
    expect(s.plan[dkey(TODAY)].dinner).toEqual(makhani);
    expect(s.plan[tomorrow].breakfast).toEqual(oats);
    expect(s.plan[tomorrow].lunch).toEqual(oats);
    expect(s.prefs.menu.breakfast).toEqual(['Upma']);
    expect(s.prefs.menu.dinner).toEqual([]);
    expect(upgradePlan(s, TODAY)).toBe(false);
  });

  it('replaces poha meals, and only those', () => {
    const poha = { name: 'Chuda (Poha) + curd', p: 8, v: true, i: ['flattened rice'] };
    const s = store({ [dkey(TODAY)]: { breakfast: poha, lunch: oats, dinner: oats } }, PLAN_VERSION);
    s.prefs.menu.breakfast = ['Poha', 'Upma'];
    expect(upgradePlan(s, TODAY)).toBe(true);
    expect(isRemovedDish(s.plan[dkey(TODAY)].breakfast.name)).toBe(false);
    expect(s.plan[dkey(TODAY)].lunch).toEqual(oats);
    expect(s.prefs.menu.breakfast).toEqual(['Upma']);
  });

  it('replaces curd rice, but not other dishes with curd', () => {
    const khichdi = { name: 'Moong Dal Khichdi + curd', p: 15, v: true, i: ['moong dal', 'curd'] };
    const s = store({ [dkey(TODAY)]: { breakfast: oats, lunch: { name: 'Curd Rice', p: 9, v: true, i: ['rice', 'curd'] }, dinner: khichdi } }, PLAN_VERSION);
    s.prefs.menu.lunch = ['Curd Rice', 'Chole + Rice'];
    expect(upgradePlan(s, TODAY)).toBe(true);
    expect(isRemovedDish(s.plan[dkey(TODAY)].lunch.name)).toBe(false);
    expect(s.plan[dkey(TODAY)].dinner).toEqual(khichdi);
    expect(s.prefs.menu.lunch).toEqual(['Chole + Rice']);
  });

  it('puts Idli + Chutney where Moong Dal Chilla was, and leaves Besan Chilla', () => {
    const besan = { name: 'Besan Chilla + curd', p: 15, v: true, i: ['besan', 'curd'] };
    const s = store({
      [dkey(TODAY)]: { breakfast: { name: 'Moong Dal Chilla (2)', p: 16, v: true, i: ['moong dal'] }, lunch: oats, dinner: oats },
      [dkey(addDays(TODAY, 1))]: { breakfast: besan, lunch: oats, dinner: oats },
    }, PLAN_VERSION);
    expect(upgradePlan(s, TODAY)).toBe(true);
    expect(s.plan[dkey(TODAY)].breakfast).toMatchObject({ name: 'Idli + Chutney (8)', p: 18, v: true });
    expect(s.plan[dkey(addDays(TODAY, 1))].breakfast).toEqual(besan);
  });

  it('makes saved idli plates 8, in the week and in picks, and leaves the rest', () => {
    const s = store({ [dkey(TODAY)]: { breakfast: { name: 'Idli + Sambar (3)', p: 10, v: true, i: [] }, lunch: oats, dinner: oats },
      [dkey(addDays(TODAY, 1))]: { breakfast: { name: 'Idli + Chutney (3)', p: 8, v: true, i: [] }, lunch: oats, dinner: oats } }, PLAN_VERSION);
    s.prefs.menu.breakfast = ['Idli + Sambar (3)', 'Upma'];
    expect(upgradePlan(s, TODAY)).toBe(true);
    expect(s.plan[dkey(TODAY)].breakfast).toMatchObject({ name: 'Idli + Sambar (8)', p: 20 });
    expect(s.plan[dkey(addDays(TODAY, 1))].breakfast).toMatchObject({ name: 'Idli + Chutney (8)', p: 18 });
    expect(s.plan[dkey(TODAY)].lunch).toEqual(oats);
    expect(s.prefs.menu.breakfast).toEqual(['Idli + Sambar (8)', 'Upma']);
    expect(upgradePlan(s, TODAY)).toBe(false);
  });

  it('renames a saved Uttapam with its new ingredients', () => {
    const s = store({ [dkey(TODAY)]: { breakfast: oats, lunch: oats, dinner: { name: 'Uttapam', p: 10, v: true, i: ['dosa batter'] } } }, PLAN_VERSION);
    s.prefs.menu.dinner = ['Uttapam'];
    expect(upgradePlan(s, TODAY)).toBe(true);
    expect(s.plan[dkey(TODAY)].dinner).toMatchObject({ name: 'Uttapam + Chutney', p: 10, v: true });
    expect(s.plan[dkey(TODAY)].dinner.i).toContain('coconut');
    expect(s.prefs.menu.dinner).toEqual(['Uttapam + Chutney']);
    expect(upgradePlan(s, TODAY)).toBe(false);
  });

  it('plans only ADDED dishes once some are added', () => {
    setAddedDishNames(['Masala Oats', 'Chole + Rice', 'Palak Paneer + 2 Roti']);
    expect(isInRotation('chole + rice')).toBe(true);
    expect(isInRotation('Rajma Chawal + salad')).toBe(false);
    const s = store({});
    s.prefs.menu = { breakfast: [], lunch: [], snacks: [], dinner: [] };
    upgradePlan(s, TODAY);
    const days = Object.values(s.plan);
    expect(days.every((d) => d.breakfast.name === 'Masala Oats')).toBe(true);
    expect(days.every((d) => d.lunch.name === 'Chole + Rice')).toBe(true);
    expect(days.every((d) => d.dinner.name === 'Palak Paneer + 2 Roti')).toBe(true);
  });

  it('uses every dish while nothing has been added', () => {
    expect(isInRotation('Anything at all')).toBe(true);
  });
});
