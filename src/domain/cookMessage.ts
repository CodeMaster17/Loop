// WhatsApp message for the cook. The cook comes twice a day, so a day's menu can be sent
// as "breakfast + lunch" (morning visit), "dinner" (evening visit), or the whole day.
// Each dish with a recipe video gets its YouTube link on the next line.

export type MessagePart = 'morning' | 'dinner' | 'all';
export type MessageLang = 'english' | 'hinglish';

export interface CookMessageInput {
  /** "Today", "Tomorrow" or a weekday like "Fri". */
  dayLabel: string;
  /** "13 Nov" */
  dateSub: string;
  cookName: string;
  lang: MessageLang;
  part: MessagePart;
  meals: { breakfast: string; lunch: string; dinner: string };
  /** lowercase dish name -> YouTube link */
  videos: Record<string, string>;
  emoji: boolean;
  /** What to put in water that night, for the next day's meals. */
  soak?: { slot: 'breakfast' | 'lunch' | 'dinner' | 'snack'; items: string[] }[];
  /** Foods to add (from your meal rules), by meal. */
  add?: Partial<Record<'breakfast' | 'lunch' | 'dinner' | 'snack' | 'preGym', string[]>>;
}

const LABELS = {
  english: { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack', preGym: 'Before gym', recipe: 'Recipe', hi: 'Hi', thanks: 'Thank you!' },
  hinglish: { breakfast: 'Nashta', lunch: 'Lunch', dinner: 'Raat ka khana', snack: 'Snack', preGym: 'Gym se pehle', recipe: 'Recipe', hi: 'Namaste', thanks: 'Dhanyavaad!' },
} as const;

const ICON = { breakfast: '🌅', lunch: '🍛', dinner: '🌙', snack: '☕', preGym: '🏋️', recipe: '▶️', hi: '🙏' } as const;

function heading(i: CookMessageInput): string {
  const { dayLabel: day, dateSub: date, part } = i;
  if (i.lang === 'hinglish') {
    const when = day === 'Today' ? `Aaj (${date})` : day === 'Tomorrow' ? `Kal (${date})` : `${day} (${date})`;
    const what = part === 'morning' ? 'ka nashta aur lunch' : part === 'dinner' ? 'raat ka khana' : 'ka menu';
    return `${when} ${what}:`;
  }
  if (part === 'dinner') {
    return day === 'Today' ? `Tonight's dinner (${date}):` : `Dinner for ${day === 'Tomorrow' ? 'tomorrow' : day} (${date}):`;
  }
  const what = part === 'morning' ? 'breakfast & lunch' : 'menu';
  const when = day === 'Today' ? "Today's" : day === 'Tomorrow' ? "Tomorrow's" : `${day}'s`;
  return `${when} ${what} (${date}):`;
}

const NEXT_DAY = {
  english: { breakfast: 'breakfast', lunch: 'lunch', dinner: 'dinner', snack: 'snack' },
  hinglish: { breakfast: 'nashta', lunch: 'lunch', dinner: 'raat ka khana', snack: 'snack' },
} as const;

/** "Tonight, please soak: rajma (tomorrow's lunch)" */
function soakLine(i: CookMessageInput, soak: NonNullable<CookMessageInput['soak']>): string {
  const today = i.dayLabel === 'Today';
  const drop = i.emoji ? '💧 ' : '';
  const meals = NEXT_DAY[i.lang];
  if (i.lang === 'hinglish') {
    const list = soak.map((s) => `${s.items.join(', ')} (${today ? 'kal' : 'agle din'} ka ${meals[s.slot]})`).join('; ');
    return `${drop}${today ? 'Aaj raat' : 'Us raat'} bhigo dena: ${list}`;
  }
  const list = soak.map((s) => `${s.items.join(', ')} (${today ? "tomorrow's" : "the next day's"} ${meals[s.slot]})`).join('; ');
  return `${drop}${today ? 'Tonight' : 'That night'}, please soak: ${list}`;
}

export function buildCookMessage(i: CookMessageInput): string {
  const L = LABELS[i.lang];
  const slots = i.part === 'morning' ? (['preGym', 'breakfast', 'lunch'] as const)
    : i.part === 'dinner' ? (['snack', 'dinner'] as const)
      : (['preGym', 'breakfast', 'lunch', 'snack', 'dinner'] as const);

  const greet = `${L.hi}${i.cookName ? ` ${i.cookName}` : ''}${i.emoji ? ` ${ICON.hi}` : ','}`;
  const lines: string[] = [greet, heading(i), ''];
  for (const slot of slots) {
    const extra = i.add?.[slot] ?? [];
    const lead = `${i.emoji ? `${ICON[slot]} ` : ''}${L[slot]}: `;
    if (slot === 'snack' || slot === 'preGym') {
      if (extra.length) lines.push(lead + extra.join(', '));
      continue;
    }
    const dish = i.meals[slot];
    lines.push(lead + dish + (extra.length ? ` (+ ${extra.join(', ')})` : ''));
    const video = i.videos[dish.toLowerCase()];
    if (video) lines.push(`${i.emoji ? `${ICON.recipe} ` : '   '}${L.recipe}: ${video}`);
  }
  if (i.part !== 'morning' && i.soak?.length) lines.push('', soakLine(i, i.soak));
  lines.push('', L.thanks);
  return lines.join('\n');
}

/** Sensible default: for today after noon the morning meals are done, so suggest dinner. */
export function defaultPart(dayLabel: string, now: Date = new Date()): MessagePart {
  return dayLabel === 'Today' && now.getHours() >= 12 ? 'dinner' : 'morning';
}
