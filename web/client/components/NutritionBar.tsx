// A day's protein and fibre, side by side, against their targets when there are any.
import { palette as p } from '../../shared/src/design/palette';
import { type FibreTotal, fibreText } from '../../shared/src/lib/nutrition';

type Goal = [number, number] | number | undefined;
const low = (g: Goal) => (Array.isArray(g) ? g[0] : g);
const label = (g: Goal) => (Array.isArray(g) ? `${g[0]}–${g[1]} g` : `${g} g`);

function Box({ name, value, amount, goal }: { name: string; value: string; amount: number; goal: Goal }) {
  const need = low(goal);
  const met = need !== undefined && amount >= need;
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ color: p.inkFaint, fontSize: 11, fontWeight: 400 }}>{name}</div>
      <div style={{ color: p.ink, fontSize: 17, fontWeight: 500, lineHeight: '23px' }}>
        {value}
        {need !== undefined ? <span style={{ color: p.inkSoft, fontSize: 12, fontWeight: 400 }}>{` / ${label(goal)}`}</span> : null}
      </div>
      {need !== undefined ? (
        <div style={{ height: 5, borderRadius: 99, background: p.surface2, overflow: 'hidden', marginTop: 3 }}>
          <div style={{ height: '100%', width: `${Math.min(100, need ? (amount / need) * 100 : 100)}%`, background: met ? p.veg : p.brand, borderRadius: 99 }} />
        </div>
      ) : null}
    </div>
  );
}

export function NutritionBar({ protein, proteinGoal, fibre, fibreGoal }: { protein: number; proteinGoal: Goal; fibre: FibreTotal; fibreGoal?: Goal }) {
  return (
    <div data-testid="nutrition" style={{ display: 'flex', gap: 16, margin: '10px 18px 0', background: p.surface, borderRadius: 14, padding: '10px 12px' }}>
      <Box name="Protein" value={`${protein} g`} amount={protein} goal={proteinGoal} />
      <Box name="Fibre (estimate)" value={fibreText(fibre)} amount={fibre.grams} goal={fibreGoal} />
    </div>
  );
}
