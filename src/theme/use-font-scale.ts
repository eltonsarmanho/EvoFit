import { useWindowDimensions } from 'react-native';

/** The system font size as a factor of the default. Updates while the app is open. */
export const useFontScale = () => useWindowDimensions().fontScale;
