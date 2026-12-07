import { View } from 'react-native';

/**
 * Stands in for `lucide-react-native` so a test can tell which glyph was drawn: each icon renders as
 * `icon-<Name>`. A testID written by the component itself would not prove it.
 */
export function namedIcons() {
  return new Proxy(
    {},
    {
      get: (_target, name) =>
        name === '__esModule' ? true : () => <View testID={`icon-${String(name)}`} />,
    },
  );
}
