// Fibre for a dish (estimated from its ingredients; see data/fibre.ts).
import { LIB } from '../data';
import { DISHES } from '../data/cuisines';
import { FIBRE_BY_DISH, FIBRE_PER_SERVING } from '../data/fibre';
import { ingredientKey } from '../domain/ingredients';

const KNOWN = new Map<string, string[]>();
[...DISHES, ...LIB].forEach((d) => { KNOWN.set(d.name.toLowerCase(), d.i); });

/** "+ 2 Roti" and plain "+ Roti" are both two rotis. Ingredients nobody has a figure for count as 0. */
export function dishFibre(name: string, ingredients?: string[]): number {
  const k = name.trim().toLowerCase();
  if (FIBRE_BY_DISH[k] !== undefined) return FIBRE_BY_DISH[k];
  const items = ingredients?.length ? ingredients : KNOWN.get(k) ?? [];
  const total = [...new Set(items.map(ingredientKey))].reduce((n, i) => n + (FIBRE_PER_SERVING[i] ?? 0), 0);
  return Math.round(total * 10) / 10;
}

export interface FibreTotal {
  grams: number;
  /** False when something added by a plan has no fibre figure, so the real total is higher. */
  complete: boolean;
}

/** A meal's fibre: the dish plus anything a plan adds to it. */
export function mealFibre(dish: { name: string; i: string[] } | null, added: { fibre?: number }[] = []): FibreTotal {
  const base = dish ? dishFibre(dish.name, dish.i) : 0;
  return {
    grams: Math.round((base + added.reduce((n, x) => n + (x.fibre ?? 0), 0)) * 10) / 10,
    complete: added.every((x) => x.fibre !== undefined),
  };
}

export function sumFibre(parts: FibreTotal[]): FibreTotal {
  return { grams: Math.round(parts.reduce((n, x) => n + x.grams, 0) * 10) / 10, complete: parts.every((x) => x.complete) };
}

/** "~29 g", or "~29 g+" when part of it isn't known. */
export function fibreText(f: FibreTotal): string {
  return `~${Math.round(f.grams)} g${f.complete ? '' : '+'}`;
}
