// Dietary fibre, estimated: grams that each ingredient brings to one ordinary home serving
// (a usual serving size times typical published fibre content). Cooks and recipes vary, so
// totals are only a guide and are always shown with "~".

/** ingredient -> grams of fibre in one serving of a dish that uses it as usual */
export const FIBRE_PER_SERVING: Record<string, number> = {
  // grains and flours
  atta: 6.8, // 2 roti, 60 g
  rice: 1.8, // 1 cup cooked
  'idli batter': 2.5, 'dosa batter': 2.5, poha: 1.8, 'puffed rice': 0.8, oats: 4, sooji: 2,
  bread: 2, maida: 1.2, 'rice flour': 1, 'ragi flour': 8.5,
  // pulses
  'toor dal': 2.7, 'moong dal': 2.8, 'chana dal': 4.5, 'urad dal': 3, 'mixed dal': 4, 'black dal': 5,
  rajma: 6.6, chole: 9, 'yellow peas': 7, 'moong sprouts': 3, 'soya chunks': 6.5, 'soya granules': 5,
  besan: 4, peanuts: 1.3,
  // vegetables and fruit
  onion: 0.6, tomato: 0.6, potato: 1.5, carrot: 1.2, peas: 1.6, capsicum: 0.8, cucumber: 0.5, spinach: 2,
  okra: 3, cauliflower: 2.5, brinjal: 3, 'mixed vegetables': 3, fenugreek: 1.5, 'raw banana': 2,
  coconut: 1.5, coriander: 0.2, 'curry leaves': 0.2, 'green chili': 0.1, garlic: 0.1, ginger: 0.1, lemon: 0.1,
  tamarind: 0.3, mustard: 0.4, 'sambar powder': 0.4,
  // no fibre worth counting
  paneer: 0, chhena: 0, curd: 0, milk: 0, butter: 0, ghee: 0, eggs: 0, chicken: 0, fish: 0, sugar: 0,
  tea: 0, coffee: 0, tofu: 1,
};

/** Dishes where an ingredient is used in a much smaller or larger amount than usual. */
export const FIBRE_BY_DISH: Record<string, number> = {
  'dal makhani + rice': 8, // rajma is only a little of it
  'samosa (2)': 3, 'pakora': 3, 'bread pakora': 4, 'aloo tikki': 2.5, 'banana bhajji': 3, 'mysore bonda': 1.5,
  'masala chai + rusk': 0.7, 'filter coffee + biscuit': 0.5, 'gupchup (pani puri)': 2, 'piaji (onion fritter)': 2.5,
  'kadhi + rice': 4, 'kadhi chawal': 4, 'sambar rice': 5, 'rasam rice': 3, 'aloo chop + muri': 4,
  'idli + sambar (8)': 9, 'idli + chutney (8)': 8.5, 'dal tadka + 2 roti + sabzi': 12, 'bhindi masala + 3 roti': 14, 'mix veg sabzi + 3 roti': 14, 'bhindi bhujiya + 2 roti': 10,
};
