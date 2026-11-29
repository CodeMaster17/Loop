// Central app state: one persisted Store plus all the actions that mutate it,
// exposed through React context so any screen/sheet can reach it.
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getDb } from './db/open';
import { applyCommand } from './lib/commands';
import { addDays, dkey } from './lib/date';
import { cancelReminder, scheduleDailyReminder } from './lib/notifications';
import { pick, recentNames, seedDay } from './lib/plan';
import { defaultPrefs, seedDayFromPrefs } from './lib/prefs';
import { dailyOf, dayAdds, setActiveDaily, setActiveRules } from './lib/activeRules';
import { followRules, PLAN_VERSION, upgradePlan, upgradeTarget } from './lib/replan';
import type { MealRules } from './domain/mealRules';
import { canTick, MADE_SLOTS, madeKey, snapshot } from './domain/made';
import { saladKey, SALADS } from './domain/salads';
import type { DayPlan, Lang, Meal, Prefs, Recipe, Settings, Slot, Store } from './types';

const KEY = 'rasoiPlanner.v1';

export function freshStore(): Store {
  const store: Store = {
    settings: { cookName: '', cookNum: '', diet: 'both', protein: 130, proteinMax: 140, lang: 'english', reminder: false },
    plan: {},
    done: {},
    cur: dkey(new Date()),
    seeded: true,
    onboarded: false,
    planVersion: PLAN_VERSION,
    prefs: defaultPrefs(),
  };
  const today = new Date();
  for (let i = 0; i < 7; i++) store.plan[dkey(addDays(today, i))] = seedDay('both', recentNames(store.plan));
  return store;
}

/** Tell the planner what you have every day, and the salads and extras you chose. */
function applyDaily(s: Pick<Store, 'settings' | 'saladPicks' | 'extras'>): void {
  setActiveDaily({ ...dailyOf(s.settings), saladPicks: s.saladPicks, extras: s.extras });
}

export interface StoreApi {
  store: Store;
  newPlan: () => void;
  swap: (slot: Slot) => void;
  /** Swap one meal on a given day (date key) for another dish. */
  swapAt: (key: string, slot: Slot) => void;
  shiftDay: (delta: number) => void;
  planWeek: () => void;
  addRecipeToToday: (r: Recipe) => void;
  applyVoiceCommand: (cmd: string) => boolean;
  toggleGroceryDone: (item: string) => void;
  setLang: (lang: Lang) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  setReminder: (on: boolean) => Promise<void>;
  /** Finish onboarding: save prefs, flip the gate, and seed the week from chosen dishes. */
  completeOnboarding: (prefs: Prefs) => void;
  /** Use (or, with null, remove) your own meal rules; only meals that break them change. */
  setMealRules: (rules: MealRules | null) => void;
  /** Say what type of day a date is, or null to follow the weekly plan. */
  setDayType: (key: string, type: string | null) => void;
  /** Add an extra to a day, or take it off. */
  toggleExtra: (key: string, name: string) => void;
  /** Put the dish you chose in a meal. */
  setMeal: (key: string, slot: Slot, meal: Meal) => void;
  /** Choose the side salad for one meal, by name. */
  setSalad: (key: string, slot: 'lunch' | 'dinner', name: string) => void;
  /** Tick (or untick) a meal as made. Only for today and earlier. */
  toggleMade: (key: string, slot: Slot) => void;
}

const StoreContext = createContext<StoreApi | null>(null);

export function useStore(): StoreApi {
  const value = useContext(StoreContext);
  if (!value) throw new Error('useStore must be used within <StoreProvider>');
  return value;
}

export function StoreProvider({ children, fallback }: { children: React.ReactNode; fallback?: React.ReactNode }) {
  const [store, setStore] = useState<Store | null>(null);

  // Load persisted state (or seed a fresh week on first run).
  useEffect(() => {
    (async () => {
      // Load the menu card's rotation (ADD / ADDED) first, so any re-plan below respects it.
      await getDb().catch(() => {});
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const s = JSON.parse(raw) as Store;
          if (s && s.plan) {
            if (!s.done) s.done = {};
            if (typeof s.onboarded !== 'boolean') s.onboarded = false;
            if (!s.prefs) s.prefs = defaultPrefs();
            applyDaily(s);
            setActiveRules(s.mealRules, s.dayTypes);
            const upgraded = upgradePlan(s);
            const followed = followRules(s) > 0;
            const retargeted = upgradeTarget(s);
            if (upgraded || followed || retargeted) AsyncStorage.setItem(KEY, JSON.stringify(s)).catch(() => {});
            setStore(s);
            return;
          }
        }
      } catch {
        /* fall through to fresh */
      }
      const fs = freshStore();
      applyDaily(fs);
      setStore(fs);
      AsyncStorage.setItem(KEY, JSON.stringify(fs)).catch(() => {});
    })();
  }, []);

  const commit = useCallback((fn: (s: Store) => void) => {
    setStore((prev) => {
      if (!prev) return prev;
      const next: Store = JSON.parse(JSON.stringify(prev));
      fn(next);
      AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  // Keep the next 7 days seeded (runs after render, never during it).
  useEffect(() => {
    if (!store) return;
    const today = new Date();
    let missing = false;
    for (let i = 0; i < 7; i++) if (!store.plan[dkey(addDays(today, i))]) { missing = true; break; }
    if (missing) {
      // Legacy AsyncStorage store — replaced by the SQLite rotation in Phase 1.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      commit((n) => {
        for (let i = 0; i < 7; i++) {
          const k = dkey(addDays(today, i));
          if (!n.plan[k]) n.plan[k] = seedDay(n.settings.diet, recentNames(n.plan), k);
        }
      });
    }
  }, [store, commit]);

  if (!store) return <>{fallback ?? null}</>;

  const api: StoreApi = {
    store,
    newPlan: () => commit((n) => { n.plan[n.cur] = seedDay(n.settings.diet, recentNames(n.plan), n.cur); n.seeded = false; }),
    swap: (slot) => commit((n) => {
      const cur = n.plan[n.cur][slot];
      n.plan[n.cur][slot] = pick(slot, n.settings.diet, [cur.name], n.cur);
      n.seeded = false;
    }),
    swapAt: (key, slot) => commit((n) => {
      const day = n.plan[key];
      if (!day || n.made?.[madeKey(key, slot)]) return;
      day[slot] = pick(slot, n.settings.diet, [day[slot].name], key);
      n.seeded = false;
    }),
    shiftDay: (delta) => commit((n) => {
      n.cur = dkey(addDays(new Date(n.cur), delta));
      if (!n.plan[n.cur]) n.plan[n.cur] = seedDay(n.settings.diet, recentNames(n.plan), n.cur);
    }),
    planWeek: () => commit((n) => {
      const today = new Date();
      for (let i = 0; i < 7; i++) {
        const k = dkey(addDays(today, i));
        const before = n.plan[k];
        n.plan[k] = seedDay(n.settings.diet, recentNames(n.plan), k);
        // Meals already made stay.
        if (before) MADE_SLOTS.forEach((s) => { if (n.made?.[madeKey(k, s)]) n.plan[k][s] = before[s]; });
      }
      n.seeded = false;
    }),
    addRecipeToToday: (r) => commit((n) => {
      const slot: Slot = r.protein >= 25 ? 'dinner' : 'lunch';
      n.plan[n.cur][slot] = { name: r.name, p: Math.round(r.protein), v: r.veg, i: r.items ?? [] };
      n.seeded = false;
    }),
    applyVoiceCommand: (cmd) => {
      const dayClone: DayPlan = JSON.parse(JSON.stringify(store.plan[store.cur]));
      const applied = applyCommand(cmd, dayClone, store.settings.diet);
      if (applied) commit((n) => { n.plan[n.cur] = dayClone; n.seeded = false; });
      return applied;
    },
    toggleGroceryDone: (item) => commit((n) => { n.done[item] = !n.done[item]; }),
    setLang: (lang) => commit((n) => { n.settings.lang = lang; }),
    updateSettings: (patch) => {
      applyDaily({ ...store, settings: { ...store.settings, ...patch } });
      commit((n) => { Object.assign(n.settings, patch); });
    },
    setReminder: async (on) => {
      commit((n) => { n.settings.reminder = on; });
      if (on) await scheduleDailyReminder(); else await cancelReminder();
    },
    completeOnboarding: (prefs) => commit((n) => {
      n.prefs = prefs;
      n.onboarded = true;
      const today = new Date();
      n.plan = {};
      for (let i = 0; i < 7; i++) {
        const k = dkey(addDays(today, i));
        n.plan[k] = seedDayFromPrefs(prefs, n.settings.diet, k);
      }
      n.cur = dkey(today);
      n.seeded = true;
    }),
    setMealRules: (rules) => {
      setActiveRules(rules, rules ? store.dayTypes : {});
      commit((n) => {
        if (rules) n.mealRules = rules; else { delete n.mealRules; delete n.dayTypes; }
        followRules(n);
      });
    },
    toggleMade: (key, slot) => {
      if (!canTick(key, dkey(new Date())) || !store.plan[key]) return;
      const day = store.plan[key];
      const add = dayAdds(key, day);
      // The pre-gym bite counts with breakfast and the snack with dinner.
      const used = [...add[slot], ...(slot === 'breakfast' ? add.preGym : slot === 'dinner' ? add.snack : [])];
      const snap = snapshot(day[slot], used);
      commit((n) => {
        const k = madeKey(key, slot);
        const made = { ...n.made };
        if (made[k]) delete made[k]; else made[k] = snap;
        n.made = made;
      });
    },
    toggleExtra: (key, name) => {
      // Extras go with the dinner tick; once that's made, the day is closed.
      if (store.made?.[madeKey(key, 'dinner')]) return;
      const now = store.extras?.[key] ?? [];
      const extras = { ...store.extras, [key]: now.includes(name) ? now.filter((n) => n !== name) : [...now, name] };
      applyDaily({ ...store, extras });
      commit((n) => { n.extras = extras; });
    },
    setMeal: (key, slot, meal) => commit((n) => {
      if (!n.plan[key] || n.made?.[madeKey(key, slot)]) return;
      n.plan[key][slot] = { name: meal.name, p: meal.p, v: meal.v, i: meal.i.slice() };
      n.seeded = false;
    }),
    setSalad: (key, slot, name) => {
      const day = store.plan[key];
      if (!day || store.made?.[madeKey(key, slot)]) return;
      const k = saladKey(key, slot);
      const applyPicks = (saladPicks: Record<string, number> | undefined) => applyDaily({ ...store, saladPicks });
      // The salad is kept as a number of steps from the day's own; find the one that gives this name.
      for (let step = 0; step < SALADS.length; step++) {
        const next = { ...store.saladPicks, [k]: step };
        applyPicks(next);
        if (dayAdds(key, day)[slot].some((x) => x.name === name)) {
          commit((n) => { n.saladPicks = next; });
          return;
        }
      }
      applyPicks(store.saladPicks);
    },
    setDayType: (key, type) => {
      const next = { ...store.dayTypes };
      if (type) next[key] = type; else delete next[key];
      setActiveRules(store.mealRules, next);
      commit((n) => { n.dayTypes = next; });
    },
  };

  return <StoreContext.Provider value={api}>{children}</StoreContext.Provider>;
}
