// Groceries: everything the next 7 days' meals need, as an icon grid in two groups —
// weekly items to buy, and bulk staples to check at home. Tap an item to tick it off.
// Icons are from thiings.co (free personal licence; the credit below is required).
import { GROCERY_ICON_IMAGES } from '../../shared/src/design/groceryIconImages';
import { palette as p } from '../../shared/src/design/palette';
import { groceryIconFor } from '../../shared/src/domain/groceryIcons';
import { defaultBuyMode, titleCase } from '../../shared/src/domain/ingredients';
import { buildOrderMessage, dayLabel, orderedKey, shiftKey, tickedCount, usedInWeek, weekStart } from '../../shared/src/domain/made';
import { dkey } from '../../shared/src/lib/date';
import { weekIngredients } from '../../shared/src/lib/plan';
import { useStore } from '../../shared/src/store';
import { useState } from 'react';
import { MadeWeek } from '../components/MadeWeek';
import { Icon } from '../components/Icon';
import { Btn } from '../components/ui';
import { imageUrl } from '../image';

const GAP = 10;

type View = 'this' | 'last' | 'next';

export function GroceryScreen({ onSendGrocery }: { onSendGrocery: (text?: string) => void }) {
  const { store } = useStore();
  const today = dkey(new Date());
  const thisMonday = weekStart(today);
  const lastMonday = shiftKey(thisMonday, -7);

  const notOrdered = (monday: string) => Object.keys(usedInWeek(store.made, monday)).some((i) => !store.done[orderedKey(monday, i)]);
  // Early in a new week, start on last week's order if some of it is still to be ordered.
  const [view, setView] = useState<View>(() => (tickedCount(store.made, thisMonday) === 0 && notOrdered(lastMonday) ? 'last' : 'this'));

  const monday = view === 'last' ? lastMonday : thisMonday;
  const order = view !== 'next';
  const uses = order ? usedInWeek(store.made, monday) : weekIngredients(store.plan);
  const doneKey = (it: string) => (order ? orderedKey(monday, it) : it);
  const byUse = Object.keys(uses).sort((a, b) => (uses[b] ?? 0) - (uses[a] ?? 0) || a.localeCompare(b));
  const weekly = byUse.filter((it) => defaultBuyMode(it) === 'weekly');
  const bulk = byUse.filter((it) => defaultBuyMode(it) === 'bulk');
  const left = byUse.filter((it) => !store.done[doneKey(it)]).length;
  const sunday = shiftKey(monday, 6);
  const ticked = tickedCount(store.made, monday);
  const meals = `${ticked} ${ticked === 1 ? 'meal' : 'meals'}`;

  const tabs: { key: View; label: string }[] = [{ key: 'this', label: 'This week' }, { key: 'last', label: 'Last week' }, { key: 'next', label: 'Next 7 days' }];
  const sub = !order ? "For the next 7 days of meals"
    : view === 'last' ? `${meals} made, ${dayLabel(monday)} to ${dayLabel(sunday)}`
      : today === sunday ? `Order today: ${meals} made this week`
        : `Order on ${dayLabel(sunday)}: ${meals} made so far`;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <h2 style={{ color: p.ink, fontSize: 22, fontWeight: 500 }}>Groceries</h2>
        <span style={{ color: p.inkSoft, fontSize: 13 }}>{`${left} of ${byUse.length} left`}</span>
      </div>
      <div role="tablist" style={{ display: 'flex', background: p.surface2, borderRadius: 10, padding: 3, marginTop: 10 }}>
        {tabs.map((t) => {
          const on = t.key === view;
          return (
            <button key={t.key} type="button" role="tab" aria-selected={on} onClick={() => setView(t.key)} style={{ flex: 1, padding: '8px 0', borderRadius: 8, textAlign: 'center', background: on ? p.surface : 'transparent', color: on ? p.ink : p.inkSoft, fontSize: 13, fontWeight: on ? 500 : 400 }}>
              {t.label}
            </button>
          );
        })}
      </div>
      <p style={{ color: p.inkSoft, fontSize: 12.5, marginTop: 8 }}>{sub}</p>

      {order ? <MadeWeek monday={monday} /> : null}
      {order && byUse.length === 0 ? (
        <p style={{ color: p.inkFaint, fontSize: 12.5, marginTop: 14 }}>Tick the meals that were made. What they used shows up here to order.</p>
      ) : null}

      <Group title={order ? 'Order fresh' : 'Buy for the week'} sub="Vegetables, dairy, fresh items" items={weekly} uses={uses} doneKey={doneKey} />
      <Group title="Bulk staples" sub="Dals, flours, spices — check what's at home" items={bulk} uses={uses} doneKey={doneKey} />

      {byUse.length > 0 ? (
        <Btn label="Send list on WhatsApp" kind="wa" icon="logo-whatsapp" onPress={() => onSendGrocery(order ? buildOrderMessage(uses, (i) => !!store.done[doneKey(i)]) : undefined)} style={{ marginTop: 20 }} />
      ) : null}

      <a href="https://www.thiings.co/things" target="_blank" rel="noopener noreferrer" style={{ display: 'block', textAlign: 'center', marginTop: 24, color: p.inkWhisper, fontSize: 10.5 }}>
        {'Icons by '}<span style={{ textDecoration: 'underline' }}>thiings.co</span>
      </a>
    </div>
  );
}

function Group({ title, sub, items, uses, doneKey }: { title: string; sub: string; items: string[]; uses: Record<string, number>; doneKey: (item: string) => string }) {
  if (items.length === 0) return null;
  return (
    <section style={{ marginTop: 22 }}>
      <div style={{ marginBottom: 10 }}>
        <h3 style={{ color: p.ink, fontSize: 17, fontWeight: 500 }}>{`${title} (${items.length})`}</h3>
        <p style={{ color: p.inkFaint, fontSize: 12 }}>{sub}</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: GAP }}>
        {items.map((it) => <GroceryTile key={it} item={it} uses={uses[it] ?? 0} doneKey={doneKey(it)} />)}
      </div>
    </section>
  );
}

function GroceryTile({ item, uses, doneKey }: { item: string; uses: number; doneKey: string }) {
  const { store, toggleGroceryDone } = useStore();
  const done = !!store.done[doneKey];
  const icon = groceryIconFor(item);

  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={`${titleCase(item)}, used in ${uses} meals`}
      className="press"
      onClick={() => toggleGroceryDone(doneKey)}
      style={{
        position: 'relative', borderRadius: 16, background: p.surface, padding: '10px 6px 9px',
        display: 'flex', flexDirection: 'column', alignItems: 'center', border: `1px solid ${done ? p.veg : p.surface}`, minWidth: 0,
      }}
    >
      <div style={{ opacity: done ? 0.35 : 1, display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
        {icon ? (
          <img src={imageUrl(GROCERY_ICON_IMAGES[icon])} alt="" style={{ width: '58%', aspectRatio: '1', objectFit: 'contain' }} />
        ) : (
          <div style={{ width: '58%', aspectRatio: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30 }}>🛒</div>
        )}
        <span className="clamp2" style={{ color: p.ink, fontSize: 12.5, fontWeight: 400, marginTop: 6, textAlign: 'center', textDecoration: done ? 'line-through' : 'none', lineHeight: '17px' }}>
          {titleCase(item)}
        </span>
        <span style={{ color: p.inkFaint, fontSize: 11, marginTop: 1 }}>{uses === 1 ? '1 meal' : `${uses} meals`}</span>
      </div>
      {done ? (
        <span className="fade-in" style={{ position: 'absolute', top: 6, right: 6, width: 20, height: 20, borderRadius: 10, background: p.veg, display: 'flex', alignItems: 'center', justifyContent: 'center', animationDuration: '150ms' }}>
          <Icon name="checkmark" size={14} color={p.white} />
        </span>
      ) : null}
    </button>
  );
}
