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
  'idli + chutney (8)': require('../../assets/dishes/own-idli-chutney.jpg'),
};
