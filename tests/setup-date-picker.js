// The native picker does not run in Jest: this stand-in keeps its props, so a test can choose or dismiss.
jest.mock('@expo/ui/community/datetime-picker', () => {
  const { View } = require('react-native');
  return { __esModule: true, default: (props) => <View {...props} testID="date-picker" /> };
});
