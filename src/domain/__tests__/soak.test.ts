import { LIB } from '../../data';
import { DISHES } from '../../data/cuisines';
import { buildCookMessage, type CookMessageInput } from '../cookMessage';
import { soakItems, soakTasks } from '../soak';

const meal = (name: string, i: string[]) => ({ name, p: 1, v: true, i });

describe('soakItems', () => {
  it.each([['rajma'], ['chole'], ['chana'], ['Kala Chana'], ['kabuli chana'], ['black dal'], ['yellow peas']])('%s goes in water', (x) => expect(soakItems([x])).toHaveLength(1));
  it.each([['chana dal'], ['roasted chana'], ['toor dal'], ['moong dal'], ['besan'], ['chana masala'], ['soya chunks'], ['moong sprouts'], ['rice']])('%s does not', (x) => expect(soakItems([x])).toEqual([]));
  it('finds every one, once', () => expect(soakItems(['black dal', 'rice', 'Rajma', 'rajma'])).toEqual(['black dal', 'rajma']));
  it('flags exactly the dishes in the app that need it', () => {
    const names = [...new Set([...LIB, ...DISHES].filter((d) => soakItems(d.i).length).map((d) => d.name))].sort();
    expect(names).toEqual(['Chole + Rice', 'Dal Makhani + Rice', 'Ghugni', 'Rajma Chawal', 'Rajma Chawal + salad']);
  });
});

it('lists what to soak for a day, by meal', () => {
  const day = { breakfast: meal('Ghugni', ['yellow peas']), lunch: meal('Upma', ['sooji']), dinner: meal('Dal Makhani + Rice', ['black dal', 'rajma']) };
  expect(soakTasks(day)).toEqual([{ slot: 'breakfast', dish: 'Ghugni', items: ['yellow peas'] }, { slot: 'dinner', dish: 'Dal Makhani + Rice', items: ['black dal', 'rajma'] }]);
  expect(soakTasks(undefined)).toEqual([]);
});

describe('cook message', () => {
  const base: CookMessageInput = {
    dayLabel: 'Today', dateSub: '30 Nov', cookName: '', lang: 'english', part: 'dinner', emoji: false, videos: {},
    meals: { breakfast: 'A', lunch: 'B', dinner: 'C' }, soak: [{ slot: 'lunch', items: ['rajma'] }, { slot: 'dinner', items: ['black dal', 'rajma'] }],
  };
  it('asks the cook in the evening and whole-day messages, not in the morning one', () => {
    const line = "Tonight, please soak: rajma (tomorrow's lunch); black dal, rajma (tomorrow's dinner)";
    expect(buildCookMessage(base)).toContain(line);
    expect(buildCookMessage({ ...base, part: 'all' })).toContain(line);
    expect(buildCookMessage({ ...base, part: 'morning' })).not.toMatch(/soak/i);
  });
  it('words it for other days, in Hinglish, and with emoji', () => {
    expect(buildCookMessage({ ...base, dayLabel: 'Fri' })).toContain("That night, please soak: rajma (the next day's lunch)");
    expect(buildCookMessage({ ...base, lang: 'hinglish' })).toContain('Aaj raat bhigo dena: rajma (kal ka lunch); black dal, rajma (kal ka raat ka khana)');
    expect(buildCookMessage({ ...base, emoji: true })).toContain('💧 Tonight');
  });
  it('changes nothing when there is nothing to soak', () => {
    expect(buildCookMessage({ ...base, soak: [] })).toBe(buildCookMessage({ ...base, soak: undefined }));
  });
});
