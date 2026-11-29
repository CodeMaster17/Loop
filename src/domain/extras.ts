// Optional extras you can add to any day, on top of the three meals. Eaten as the snack.
export interface Extra {
  name: string;
  short: string;
  /** rough grams for one helping */
  protein: number;
  fibre: number;
  items: string[];
}

export const EXTRAS: Extra[] = [
  { name: 'Boiled chana with onion, tomato', short: 'Boiled chana', protein: 9, fibre: 7, items: ['kala chana', 'onion', 'tomato'] },
];
