// Photos you chose yourself for a dish. They win over Unsplash and the bundled Wikimedia ones.
import type { ImageSourcePropType } from 'react-native';

/** lowercase dish name -> photo */
export const OWN_DISH_PHOTOS: Record<string, ImageSourcePropType> = {
  'bhindi bhujiya + 2 roti': require('../../assets/dishes/own-bhindi-bhujiya.jpg'),
  'bhindi masala + 3 roti': require('../../assets/dishes/own-bhindi-masala.jpg'),
  'egg curry masala (3 eggs) + rice': require('../../assets/dishes/own-egg-curry-masala.jpg'),
  'soya chunk curry + rice': require('../../assets/dishes/own-soya-curry.jpg'),
  'aloo gobi + 2 roti': require('../../assets/dishes/own-aloo-gobi.jpg'),
  'uttapam + chutney': require('../../assets/dishes/own-uttapam-chutney.jpg'),
  'mix veg sabzi + 3 roti': require('../../assets/dishes/own-mix-veg.jpg'),
  'mix veg + 2 roti': require('../../assets/dishes/own-mix-veg.jpg'),
  'aloo gobi curry + rice': require('../../assets/dishes/own-aloo-gobi-curry.jpg'),
  'toor dal + rice': require('../../assets/dishes/own-toor-dal.jpg'),
  'chana dal + rice': require('../../assets/dishes/own-chana-dal.jpg'),
  'idli + chutney (8)': require('../../assets/dishes/own-idli-chutney.jpg'),
};

/** Photos for extras (domain/extras.ts), by name. */
export const EXTRA_PHOTOS: Record<string, ImageSourcePropType> = {
  'Boiled chana with onion, tomato': require('../../assets/dishes/own-boiled-chana.jpg'),
};
