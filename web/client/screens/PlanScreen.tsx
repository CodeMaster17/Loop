// Plan tab: the whole week, today first. Each day is a row of three photo cards
// (breakfast, lunch, dinner) with the day's protein against your target and a
// button to send that day's menu to the cook.
import { palette as p } from '../../shared/src/design/palette';
import { averageProtein, planDays } from '../../shared/src/domain/planDays';
import { useDishPhotos } from '../../shared/src/hooks/useDishPhotos';
import { dailyOf, dayAdds, dayRules } from '../../shared/src/lib/activeRules';
import { dayProtein } from '../../shared/src/lib/plan';
import { useStore } from '../../shared/src/store';
import type { DayPlan, Slot } from '../../shared/src/types';
import { DayRulesCard } from '../components/DayRulesCard';
import { MealPhotoCard } from '../components/MealPhotoCard';
import { fibreText, mealFibre, sumFibre } from '../../shared/src/lib/nutrition';
import { useMemo } from 'react';
import { Btn } from '../components/ui';

const GUTTER = 18;
const GAP = 10;
const SLOTS: { slot: Slot; label: 'BREAKFAST' | 'LUNCH' | 'DINNER' }[] = [
  { slot: 'breakfast', label: 'BREAKFAST' },
  { slot: 'lunch', label: 'LUNCH' },
  { slot: 'dinner', label: 'DINNER' },
];

export function PlanScreen({ onSend }: { onSend: (key: string) => void }) {
  const { store, swapAt, planWeek } = useStore();
  const photos = useDishPhotos();
  const target = store.settings.protein;

  const { powder, salad } = dailyOf(store.settings);
  const rules = store.mealRules;
  const days = planDays(new Date(), 7).filter((d) => store.plan[d.key]);
  // Recomputed only when something it depends on changes (the store is replaced on each change).
  const byDay = useMemo(
    () => Object.fromEntries(planDays(new Date(), 7).map((d) => [d.key, rules ? dayRules(d.key, store.plan[d.key]) : null])),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- dayRules reads the daily foods and day types set with the store
    [rules, store.plan, powder, salad, store.dayTypes],
  );
  const avg = averageProtein(days.map((d) => byDay[d.key]?.protein ?? dayProtein(store.plan[d.key]) + powder));

  const fibreOf = (key: string) => {
    const add = byDay[key]?.add ?? dayAdds(key, store.plan[key]);
    return sumFibre([
      ...SLOTS.map((s) => mealFibre(store.plan[key][s.slot], add[s.slot])), mealFibre(null, add.snack), mealFibre(null, add.preGym),
    ]);
  };
  // Without a plan: one line for what you have every day.
  const extrasLine = (key: string) => {
    const add = dayAdds(key, store.plan[key]);
    const meals = (['lunch', 'dinner'] as const).filter((m) => add[m].length > 0);
    return [powder ? `Protein powder ${powder} g` : '', meals.length ? `Salad with ${meals.join(' and ')}` : ''].filter(Boolean).join(' · ');
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', padding: `0 ${GUTTER}px` }}>
        <h2 style={{ color: p.ink, fontSize: 22, fontWeight: 500 }}>This week</h2>
        <span style={{ color: p.inkSoft, fontSize: 13 }}>{`~${avg} g protein / day`}</span>
      </div>

      {days.map((d) => {
        const plan = store.plan[d.key] as DayPlan;
        const dr = byDay[d.key];
        const total = dr?.protein ?? dayProtein(plan) + powder;
        const goal = dr ? `${dr.type.protein[0]}–${dr.type.protein[1]}` : `${target}`;
        const met = total >= (dr ? dr.type.protein[0] : target);
        return (
          <section key={d.key} style={{ marginTop: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', padding: `0 ${GUTTER}px`, marginBottom: 10, gap: 8 }}>
              <span style={{ color: d.isToday ? p.brand : p.ink, fontSize: 18, fontWeight: 500 }}>{d.label}</span>
              <span style={{ color: p.inkFaint, fontSize: 13, flex: 1 }}>{d.sub}</span>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1 }}>
              <span style={{ background: met ? p.vegSoft : p.brandSoft, borderRadius: 99, padding: '3px 9px', color: met ? p.vegDeep : p.brandInk, fontSize: 12, fontWeight: 500 }}>
                {`${total}/${goal} g`}
              </span>
                <span data-testid="fibre" style={{ color: p.inkSoft, fontSize: 11, paddingRight: 4, whiteSpace: 'nowrap' }}>{`${fibreText(fibreOf(d.key))} fibre`}</span>
              </div>
              <Btn kind="wa" size="sm" icon="logo-whatsapp" label="Send" onPress={() => onSend(d.key)} />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: GAP, padding: `0 ${GUTTER}px` }}>
              {SLOTS.map((s) => (
                <MealPhotoCard
                  key={s.slot}
                  slotLabel={s.label}
                  meal={plan[s.slot]}
                  photo={photos[plan[s.slot].name.toLowerCase()]}
                  onSwap={() => swapAt(d.key, s.slot)}
                />
              ))}
            </div>
            {!dr && extrasLine(d.key) ? <p style={{ color: p.inkSoft, fontSize: 12, margin: `8px ${GUTTER}px 0` }}>{`+ ${extrasLine(d.key)}`}</p> : null}
            {rules && dr ? <DayRulesCard dateKey={d.key} rules={rules} day={dr} /> : null}
          </section>
        );
      })}

      <div style={{ padding: `0 ${GUTTER}px`, marginTop: 26 }}>
        <Btn label="Re-plan the whole week" kind="primary" icon="shuffle" onPress={planWeek} />
      </div>

      <p style={{ color: p.inkWhisper, fontSize: 10.5, textAlign: 'center', marginTop: 28 }}>
        Food photos from Unsplash and Wikimedia Commons · credited on the Menu card
      </p>
    </div>
  );
}
