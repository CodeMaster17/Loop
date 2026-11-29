// "Put this in water tonight" for the next day's meals, shown on the day before.
import { palette as p } from '../../shared/src/design/palette';
import type { SoakTask } from '../../shared/src/domain/soak';
import { titleCase } from '../../shared/src/domain/ingredients';
import { Icon } from './Icon';

/** `when` is "Tonight" for today, else e.g. "Fri night". */
export function SoakBanner({ when, tasks, strong }: { when: string; tasks: SoakTask[]; strong: boolean }) {
  if (tasks.length === 0) return null;
  return (
    <div data-testid="soak" role="note" style={{ display: 'flex', gap: 9, margin: '10px 18px 0', padding: '9px 12px', borderRadius: 12, background: strong ? '#E3F1FD' : p.surface, border: `1px solid ${strong ? '#7DB9EC' : p.line}` }}>
      <Icon name="water" size={17} color="#2F86D0" style={{ marginTop: 1 }} />
      <div style={{ minWidth: 0 }}>
        <div style={{ color: '#1B5E97', fontSize: 13, fontWeight: 500 }}>{`${when}: put in water`}</div>
        {tasks.map((t) => (
          <div key={t.slot} style={{ color: p.ink, fontSize: 12.5, lineHeight: '17px' }}>
            {`${t.items.map(titleCase).join(', ')} `}<span style={{ color: p.inkSoft }}>{`for the next day's ${t.slot} (${t.dish})`}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
