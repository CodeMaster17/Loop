// Side salads for lunch and dinner. A different one each time, and you can change any of them.
import type { GroceryIcon } from './groceryIcons';

export interface SaladType {
  name: string;
  icon: GroceryIcon;
  /** rough grams for one side serving */
  protein: number;
  fibre: number;
  items: string[];
}

export const SALADS: SaladType[] = [
  { name: 'Kachumber salad', icon: 'chopped-vegetables', protein: 1, fibre: 2, items: ['cucumber', 'tomato', 'onion', 'lemon'] },
  { name: 'Cucumber carrot salad', icon: 'cucumber', protein: 1, fibre: 2, items: ['cucumber', 'carrot', 'lemon'] },
  { name: 'Sprouts salad', icon: 'sprout', protein: 4, fibre: 3, items: ['moong sprouts', 'onion', 'tomato', 'lemon'] },
  { name: 'Onion lemon salad', icon: 'onion', protein: 1, fibre: 1, items: ['onion', 'lemon', 'green chili'] },
  { name: 'Carrot capsicum salad', icon: 'carrot', protein: 1, fibre: 2, items: ['carrot', 'capsicum', 'lemon'] },
  { name: 'Tomato cucumber salad', icon: 'tomato', protein: 1, fibre: 1.5, items: ['tomato', 'cucumber', 'coriander'] },
];

export const saladKey = (key: string, slot: 'lunch' | 'dinner') => `${key}|${slot}`;

/** The salad for a meal: they take turns by date, lunch and dinner differ, and each change moves one on. */
export function saladFor(dayNumber: number, slot: 'lunch' | 'dinner', changed = 0, allowed: (s: SaladType) => boolean = () => true): SaladType | null {
  const list = SALADS.filter(allowed);
  if (list.length === 0) return null;
  const n = dayNumber + (slot === 'dinner' ? Math.floor(list.length / 2) : 0) + changed;
  return list[((n % list.length) + list.length) % list.length];
}
