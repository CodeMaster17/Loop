// Setup → Your plan: paste the plan text, check it, and use it. Stored on this device only.
import { useState } from 'react';
import { palette as c } from '../../shared/src/design/palette';
import { parseMealRules } from '../../shared/src/domain/mealRules';
import { useStore } from '../../shared/src/store';
import { Btn } from '../components/ui';

export function MealRulesForm() {
  const { store, setMealRules } = useStore();
  const current = store.mealRules;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);

  const use = () => {
    const r = parseMealRules(text);
    if ('error' in r) { setError(r.error); return; }
    setMealRules(r.rules);
    setText('');
    setError(null);
    setEditing(false);
  };
  const remove = () => {
    if (window.confirm('Remove your plan from Rasoi?\n\nYour meals stay as they are. You can paste the plan again later.')) setMealRules(null);
  };

  return (
    <section style={{ marginTop: 18, border: `1px solid ${c.line}`, borderRadius: 12, padding: 14 }}>
      <h3 style={{ color: c.ink, fontWeight: 500, fontSize: 14.5 }}>Your plan</h3>
      <p style={{ color: c.inkSoft, fontSize: 12.5, marginTop: 2 }}>
        {current ? `Using “${current.name}”.` : 'Paste your training and meal plan so Rasoi follows it. It stays on this device.'}
      </p>
      {current && !editing ? current.notes.map((n) => <p key={n} style={{ color: c.inkFaint, fontSize: 12, marginTop: 4 }}>{`• ${n}`}</p>) : null}
      {editing ? (
        <>
          <textarea
            aria-label="Plan text"
            value={text}
            onChange={(e) => { setText(e.target.value); setError(null); }}
            placeholder="Paste the plan here"
            rows={6}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            style={{ width: '100%', marginTop: 10, border: `1px solid ${error ? c.nonVeg : c.line}`, background: c.surface2, color: c.ink, borderRadius: 11, padding: 12, fontSize: 13, resize: 'vertical' }}
          />
          {error ? <p role="alert" style={{ color: c.nonVeg, fontSize: 12, marginTop: 4 }}>{error}</p> : null}
        </>
      ) : null}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10 }}>
        {editing
          ? <Btn label="Use this plan" kind="primary" size="sm" onPress={use} />
          : <Btn label={current ? 'Replace plan' : 'Add your plan'} size="sm" onPress={() => setEditing(true)} />}
        {editing ? <button type="button" onClick={() => { setEditing(false); setError(null); setText(''); }} style={{ color: c.inkSoft, fontSize: 13, fontWeight: 400, padding: 4 }}>Cancel</button> : null}
        {current && !editing ? <button type="button" onClick={remove} style={{ color: c.nonVeg, fontSize: 13, fontWeight: 400, padding: 4 }}>Remove</button> : null}
      </div>
    </section>
  );
}
