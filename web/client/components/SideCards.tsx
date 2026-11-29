// Small cards under a day's three meals, one per column: your protein shake under breakfast,
// and a side salad under lunch and dinner (tap a salad to change it).
import { GROCERY_ICON_IMAGES } from '../../shared/src/design/groceryIconImages';
import { palette as p } from '../../shared/src/design/palette';
import { type AddSlot, type Portion, SHAKE } from '../../shared/src/domain/mealRules';
import { madeKey } from '../../shared/src/domain/made';
import { SALADS } from '../../shared/src/domain/salads';
import { useStore } from '../../shared/src/store';
import { imageUrl } from '../image';
import { Icon } from './Icon';

const card: React.CSSProperties = {
  position: 'relative', minWidth: 0, width: '100%', background: p.surface, borderRadius: 14, padding: '8px 6px 9px',
  display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
};
const nameStyle: React.CSSProperties = { color: p.ink, fontSize: 11.5, lineHeight: '15px', marginTop: 4 };
const sub: React.CSSProperties = { color: p.inkSoft, fontSize: 11, marginTop: 1 };

/** A shaker bottle, drawn here so it needs no image file. */
function Shaker() {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" aria-hidden style={{ display: 'block' }}>
      <path d="M12 15h20l-2.2 23.2a3 3 0 0 1-3 2.8h-9.6a3 3 0 0 1-3-2.8z" fill="#EDEFF4" />
      <path d="M13.1 25h17.8l-1.3 13.2a3 3 0 0 1-3 2.8h-9.2a3 3 0 0 1-3-2.8z" fill="#C98B5B" />
      <path d="M13.1 25c3-1.8 5.9 1.8 8.9 0s5.9-1.8 8.9 0v2H13.3z" fill="#DDA877" />
      <rect x="10" y="10" width="24" height="6" rx="2.4" fill={p.bar} />
      <path d="M18 10V6.5A2.5 2.5 0 0 1 20.5 4h5a1.5 1.5 0 0 1 0 3H24v3z" fill={p.brand} />
      <path d="M27.5 20h3M27.2 30h2.4M27 34h2" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function SideCards({ dateKey, add, onPickSalad }: { dateKey: string; add: Record<AddSlot, Portion[]>; onPickSalad: (slot: 'lunch' | 'dinner') => void }) {
  const { store } = useStore();
  const shake = add.breakfast.find((x) => x.name === SHAKE);
  const salad = (slot: 'lunch' | 'dinner') => {
    const type = SALADS.find((t) => add[slot].some((x) => x.name === t.name));
    if (!type) return <div />;
    const made = !!store.made?.[madeKey(dateKey, slot)]; // already eaten: can't be changed
    return (
      <button type="button" className="press" data-testid="salad" aria-label={made ? `${type.name} with ${slot}` : `${type.name} with ${slot}. Tap to change`} disabled={made} onClick={() => onPickSalad(slot)} style={card}>
        <span style={{ position: 'absolute', top: 6, right: 6 }}><Icon name={made ? 'checkmark' : 'swap'} size={12} color={made ? p.veg : p.inkFaint} /></span>
        <img src={imageUrl(GROCERY_ICON_IMAGES[type.icon])} alt="" style={{ width: 44, height: 44, objectFit: 'contain' }} />
        <span className="clamp2" style={{ ...nameStyle, WebkitLineClamp: 3 }}>{type.name}</span>
        <span style={sub}>{`${type.protein}g · ~${type.fibre}g fibre`}</span>
      </button>
    );
  };
  if (!shake && !add.lunch.length && !add.dinner.length) return null;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, padding: '10px 18px 0' }}>
      {shake ? (
        <div style={card} data-testid="shake">
          <Shaker />
          <span style={nameStyle}>{SHAKE}</span>
          <span style={sub}>{`${shake.protein}g protein`}</span>
        </div>
      ) : <div />}
      {salad('lunch')}
      {salad('dinner')}
    </div>
  );
}
