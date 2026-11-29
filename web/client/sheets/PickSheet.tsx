// Choose what goes in a meal: the menu for that meal (or another one's), or a side salad.
import { useState } from 'react';
import { palette as p } from '../../shared/src/design/palette';
import { GROCERY_ICON_IMAGES } from '../../shared/src/design/groceryIconImages';
import { dayLabel } from '../../shared/src/domain/made';
import { SALADS } from '../../shared/src/domain/salads';
import { soakItems } from '../../shared/src/domain/soak';
import { useDishPhotos } from '../../shared/src/hooks/useDishPhotos';
import { isAllowedOn } from '../../shared/src/lib/activeRules';
import { dishImage } from '../../shared/src/lib/dishImage';
import { dishFibre } from '../../shared/src/lib/nutrition';
import { menuFor } from '../../shared/src/lib/plan';
import { useStore } from '../../shared/src/store';
import type { Slot } from '../../shared/src/types';
import { Icon } from '../components/Icon';
import { Sheet, VegMark } from '../components/ui';
import { imageUrl } from '../image';

export interface PickCtx {
  key: string;
  slot: Slot;
  kind: 'meal' | 'salad';
  /** What is there now. */
  current: string;
}

const MEALS: Slot[] = ['breakfast', 'lunch', 'dinner'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const row: React.CSSProperties = { display: 'flex', width: '100%', alignItems: 'center', gap: 11, padding: '8px 6px', borderRadius: 12 };

export function PickSheet({ ctx, onClose }: { ctx: PickCtx | null; onClose: () => void }) {
  return (
    <Sheet visible={!!ctx} onClose={onClose}>
      {ctx ? (ctx.kind === 'salad'
        ? <SaladList key={`${ctx.key}${ctx.slot}`} ctx={ctx} onClose={onClose} />
        : <MealList key={`${ctx.key}${ctx.slot}`} ctx={ctx} onClose={onClose} />) : null}
    </Sheet>
  );
}

function MealList({ ctx, onClose }: { ctx: PickCtx; onClose: () => void }) {
  const { store, setMeal } = useStore();
  const photos = useDishPhotos();
  const [from, setFrom] = useState<Slot>(ctx.slot);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const list = menuFor(from, store.settings.diet, ctx.key).filter((m) => !q || m.name.toLowerCase().includes(q));

  return (
    <div style={{ minHeight: '62dvh' }}>
      <h2 style={{ color: p.ink, fontSize: 18, fontWeight: 500 }}>{`Choose ${ctx.slot}`}</h2>
      <p style={{ color: p.inkSoft, fontSize: 12.5, marginTop: 2 }}>{`${dayLabel(ctx.key)} · now: ${ctx.current}`}</p>
      <label style={{ display: 'flex', alignItems: 'center', background: p.surface2, borderRadius: 12, padding: '0 12px', height: 44, marginTop: 12 }}>
        <Icon name="search" size={17} color={p.inkSoft} />
        <input type="search" aria-label="Search dishes" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search dishes" autoCorrect="off" autoCapitalize="none" style={{ flex: 1, minWidth: 0, marginLeft: 8, border: 0, background: 'transparent', color: p.ink, fontSize: 15, WebkitAppearance: 'none' }} />
      </label>
      <div role="tablist" style={{ display: 'flex', background: p.surface2, borderRadius: 10, padding: 3, margin: '10px 0 8px' }}>
        {MEALS.map((m) => (
          <button key={m} type="button" role="tab" aria-selected={m === from} onClick={() => setFrom(m)} style={{ flex: 1, padding: '7px 0', borderRadius: 8, textAlign: 'center', fontSize: 13, background: m === from ? p.surface : 'transparent', color: m === from ? p.ink : p.inkSoft, fontWeight: m === from ? 500 : 400 }}>{cap(m)}</button>
        ))}
      </div>
      {list.map((m) => {
        const img = dishImage(m.name, photos[m.name.toLowerCase()]);
        const now = m.name === ctx.current;
        return (
          <button key={m.name} type="button" data-testid="pick" aria-current={now} onClick={() => { setMeal(ctx.key, ctx.slot, m); onClose(); }} style={{ ...row, background: now ? p.brandSoft : 'transparent' }}>
            {img ? <img src={imageUrl(img.source)} alt="" loading="lazy" style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover', flexShrink: 0, background: p.surface2 }} /> : <span style={{ width: 52, height: 52, borderRadius: 12, background: p.surface2, flexShrink: 0 }} />}
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="pick-name clamp2" style={{ color: p.ink, fontSize: 14, lineHeight: '18px' }}>{m.name}</span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 3, color: p.inkSoft, fontSize: 12 }}>
                <VegMark veg={m.v} size={11} />{`${m.p}g protein · ~${Math.round(dishFibre(m.name, m.i))}g fibre`}{soakItems(m.i).length ? ' · 💧 soak' : ''}
              </span>
            </span>
            {now ? <Icon name="checkmark" size={18} color={p.brand} /> : m.added ? <span style={{ color: p.brandInk, fontSize: 10.5 }}>ADDED</span> : null}
          </button>
        );
      })}
      {list.length === 0 ? <p style={{ color: p.inkFaint, fontSize: 13, textAlign: 'center', marginTop: 24 }}>No dishes match</p> : null}
    </div>
  );
}

function SaladList({ ctx, onClose }: { ctx: PickCtx; onClose: () => void }) {
  const { setSalad } = useStore();
  const slot = ctx.slot === 'dinner' ? 'dinner' : 'lunch';
  return (
    <div>
      <h2 style={{ color: p.ink, fontSize: 18, fontWeight: 500 }}>{`Salad with ${slot}`}</h2>
      <p style={{ color: p.inkSoft, fontSize: 12.5, marginTop: 2, marginBottom: 8 }}>{dayLabel(ctx.key)}</p>
      {SALADS.filter((t) => isAllowedOn(ctx.key, t.name, t.items)).map((t) => {
        const now = t.name === ctx.current;
        return (
          <button key={t.name} type="button" data-testid="pick" aria-current={now} onClick={() => { setSalad(ctx.key, slot, t.name); onClose(); }} style={{ ...row, background: now ? p.brandSoft : 'transparent' }}>
            <img src={imageUrl(GROCERY_ICON_IMAGES[t.icon])} alt="" style={{ width: 42, height: 42, objectFit: 'contain', flexShrink: 0 }} />
            <span style={{ flex: 1 }}>
              <span className="pick-name" style={{ display: 'block', color: p.ink, fontSize: 14 }}>{t.name}</span>
              <span style={{ color: p.inkSoft, fontSize: 12 }}>{`${t.protein}g protein · ~${t.fibre}g fibre · ${t.items.join(', ')}`}</span>
            </span>
            {now ? <Icon name="checkmark" size={18} color={p.brand} /> : null}
          </button>
        );
      })}
    </div>
  );
}
