// Photos you chose yourself for a dish. They win over Unsplash and the bundled Wikimedia ones.
import type { ImageSourcePropType } from 'react-native';

/** lowercase dish name -> photo */
export const OWN_DISH_PHOTOS: Record<string, ImageSourcePropType> = {
  'idli + chutney (3)': require('../../assets/dishes/own-idli-chutney.jpg'),
};
