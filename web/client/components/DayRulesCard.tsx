// Under a day's meals when you've added your own plan: the type of day (tap to change it for
// that date), its targets, and what to add to each meal.
import { useState } from 'react';
import { palette as p } from '../../shared/src/design/palette';
import type { AddSlot, DayRules, MealRules } from '../../shared/src/domain/mealRules';
import { dayTypeFor, sessionFor } from '../../shared/src/domain/mealRules';
import { fibreText, mealFibre } from '../../shared/src/lib/nutrition';
import type { DayPlan } from '../../shared/src/types';
import { useStore } from '../../shared/src/store';

const ROWS: { slot: AddSlot; label: string }[] = [
  { slot: 'preGym', label: 'Before gym' },
  { slot: 'breakfast', label: 'Breakfast' },
  { slot: 'lunch', label: 'Lunch' },
  { slot: 'snack', label: 'Snack' },
  { slot: 'dinner', label: 'Dinner' },
];

export function DayRulesCard({ dateKey, rules, day, plan }: { dateKey: string; rules: MealRules; day: DayRules; plan: DayPlan }) {
  const { setDayType } = useStore();
  const [open, setOpen] = useState(false);
  const rows = ROWS.filter((r) => day.add[r.slot].length > 0 || (r.slot !== 'snack' && r.slot !== 'preGym'));
  // What the whole meal comes to: the dish and everything added to it.
  const mealTotal = (slot: AddSlot) => {
    const dish = slot === 'snack' || slot === 'preGym' ? null : plan[slot];
    const protein = (dish?.p ?? 0) + day.add[slot].reduce((n, x) => n + x.protein, 0);
    return `${Math.round(protein)} g protein · ${fibreText(mealFibre(dish, day.add[slot]))} fibre`;
  };
  const session = sessionFor(rules, dateKey, day.typeKey);
  const missing = Object.values(day.add).flat().some((x) => x.fibre === undefined);
  const choose = (key: string) => {
    // Picking what the weekly plan already says clears the change.
    setDayType(dateKey, key === dayTypeFor(rules, dateKey) ? null : key);
    setOpen(false);
  };

  return (
    <div style={{ margin: '10px 18px 0', background: p.surface, borderRadius: 14, padding: '10px 12px' }}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 8 }}>
        <span style={{ color: p.brandInk, background: p.brandSoft, borderRadius: 99, padding: '3px 9px', fontSize: 12, fontWeight: 500 }}>{`${day.type.label} ▾`}</span>
        {day.type.kcal ? <span style={{ color: p.inkSoft, fontSize: 12 }}>{`${day.type.kcal[0]}–${day.type.kcal[1]} kcal target`}</span> : null}
      </button>
      {session ? <p style={{ color: p.ink, fontSize: 13, marginTop: 8 }}>{`Workout: ${session}`}</p> : null}
      <p style={{ color: p.inkSoft, fontSize: 12.5, marginTop: session ? 2 : 8 }}>
        {`Protein for this day: ${day.type.protein[0]}–${day.type.protein[1]} g · planned ${day.protein} g`}
      </p>
      {open ? (
        <div role="group" aria-label="Type of day" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
          {Object.entries(rules.dayTypes).map(([key, t]) => {
            const on = key === day.typeKey;
            return (
              <button key={key} type="button" aria-pressed={on} onClick={() => choose(key)} style={{ padding: '7px 11px', borderRadius: 8, fontSize: 12.5, fontWeight: 400, background: on ? p.brand : p.surface2, color: on ? p.white : p.inkSoft }}>
                {t.label}
              </button>
            );
          })}
        </div>
      ) : null}
      {rows.map((r) => (
        <div key={r.slot} style={{ display: 'flex', gap: 8, marginTop: 6, fontSize: 12.5, lineHeight: '17px' }}>
          <span style={{ width: 74, flexShrink: 0, color: p.inkFaint }}>{r.label}{day.type.mealAfter === r.slot ? <span style={{ display: 'block', color: p.brandInk, fontSize: 10.5 }}>after workout</span> : null}</span>
          <span style={{ color: p.ink, minWidth: 0 }}>
            {day.add[r.slot].length ? `+ ${day.add[r.slot].map((x) => (x.protein ? `${x.name} (${x.protein} g)` : x.name)).join(' + ')}` : 'Nothing to add'}
            <span style={{ display: 'block', color: p.vegDeep, fontSize: 11.5, fontWeight: 400 }}>{mealTotal(r.slot)}</span>
          </span>
        </div>
      ))}
      {missing ? <p style={{ color: p.brandInk, fontSize: 11.5, marginTop: 8 }}>Some added foods have no fibre number, so fibre is higher than shown. Paste the new plan in Setup to count them.</p> : null}
      {day.type.note ? <p style={{ color: p.inkSoft, fontSize: 12, marginTop: 8 }}>{day.type.note}</p> : null}
    </div>
  );
}
