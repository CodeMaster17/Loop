// Photos you chose yourself for a dish. They win over Unsplash and the bundled Wikimedia ones.
import type { ImageSourcePropType } from 'react-native';

/** lowercase dish name -> photo */
export const OWN_DISH_PHOTOS: Record<string, ImageSourcePropType> = {
  'bhindi bhujiya + 2 roti': require('../../assets/dishes/own-bhindi-bhujiya.jpg'),
  'bhindi masala + 3 roti': require('../../assets/dishes/own-bhindi-masala.jpg'),
  'egg curry masala (3 eggs) + rice': require('../../assets/dishes/own-egg-curry-masala.jpg'),
  'idli + chutney (8)': require('../../assets/dishes/own-idli-chutney.jpg'),
};
