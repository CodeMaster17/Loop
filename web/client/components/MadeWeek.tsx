// What was made this week: one row per day up to today, a tick for each meal. Lets you tick a
// day you forgot, since the Plan tab starts from today.
import { palette as p } from '../../shared/src/design/palette';
import { canTick, dayLabel, MADE_SLOTS, madeKey, weekKeys } from '../../shared/src/domain/made';
import { dkey } from '../../shared/src/lib/date';
import { useStore } from '../../shared/src/store';
import { Icon } from './Icon';

export function MadeWeek({ monday }: { monday: string }) {
  const { store, toggleMade } = useStore();
  const today = dkey(new Date());
  const days = weekKeys(monday).filter((k) => canTick(k, today) && store.plan[k]);
  if (days.length === 0) return <p style={{ color: p.inkFaint, fontSize: 12.5, marginTop: 10 }}>No meals planned for that week.</p>;
  return (
    <div style={{ background: p.surface, borderRadius: 14, padding: '4px 12px 10px', marginTop: 12 }}>
      {days.map((k) => (
        <div key={k} data-testid="made-day" style={{ paddingTop: 8 }}>
          <div style={{ color: k === today ? p.brand : p.inkSoft, fontSize: 12 }}>{k === today ? `Today, ${dayLabel(k)}` : dayLabel(k)}</div>
          {MADE_SLOTS.map((s) => {
            const m = store.made?.[madeKey(k, s)];
            return (
              <button
                key={s}
                type="button"
                role="checkbox"
                aria-checked={!!m}
                aria-label={`${dayLabel(k)} ${s} made`}
                onClick={() => toggleMade(k, s)}
                style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 9, padding: '6px 0' }}
              >
                <span style={{ width: 22, height: 22, borderRadius: 11, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: m ? p.veg : 'transparent', border: `1.5px solid ${m ? p.veg : p.inkWhisper}` }}>
                  {m ? <Icon name="checkmark" size={14} color={p.white} /> : null}
                </span>
                <span className="clamp1" style={{ color: m ? p.ink : p.inkSoft, fontSize: 13 }}>{m?.name ?? store.plan[k][s].name}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
