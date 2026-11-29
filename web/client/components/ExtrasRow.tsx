// Extras for a day: tap to add one (or take it off). Added ones count in the day's protein and
// fibre, go to the cook and the groceries, and are soaked the night before if they need it.
import { EXTRA_PHOTOS } from '../../shared/src/design/ownDishPhotos';
import { palette as p } from '../../shared/src/design/palette';
import { EXTRAS } from '../../shared/src/domain/extras';
import { madeKey } from '../../shared/src/domain/made';
import { isAllowedOn } from '../../shared/src/lib/activeRules';
import { useStore } from '../../shared/src/store';
import { imageUrl } from '../image';
import { Icon } from './Icon';

export function ExtrasRow({ dateKey }: { dateKey: string }) {
  const { store, toggleExtra } = useStore();
  const closed = !!store.made?.[madeKey(dateKey, 'dinner')];
  return (
    <div style={{ padding: '10px 18px 0', display: 'flex', flexDirection: 'column', gap: 8 }}>
      {EXTRAS.filter((x) => isAllowedOn(dateKey, x.name, x.items)).map((x) => {
        const on = !!store.extras?.[dateKey]?.includes(x.name);
        return (
          <button
            key={x.name}
            type="button"
            data-testid="extra"
            aria-pressed={on}
            disabled={closed}
            aria-label={`${on ? 'Remove' : 'Add'} ${x.name}`}
            onClick={() => toggleExtra(dateKey, x.name)}
            style={{ display: 'flex', width: '100%', alignItems: 'center', gap: 10, padding: 7, borderRadius: 14, background: p.surface, border: `1px solid ${on ? p.veg : p.surface}` }}
          >
            <img src={imageUrl(EXTRA_PHOTOS[x.name])} alt="" loading="lazy" style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="clamp1" style={{ display: 'block', color: p.ink, fontSize: 12.5 }}>{x.name}</span>
              <span style={{ color: p.inkSoft, fontSize: 11.5 }}>{`Extra · ${x.protein}g protein · ~${x.fibre}g fibre`}</span>
            </span>
            <span style={{ width: 26, height: 26, borderRadius: 13, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: on ? p.veg : p.brandSoft }}>
              <Icon name={on ? 'checkmark' : 'add'} size={16} color={on ? p.white : p.brand} />
            </span>
          </button>
        );
      })}
    </div>
  );
}
