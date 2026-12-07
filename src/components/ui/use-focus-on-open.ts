import { useEffect, useRef, type ComponentRef } from 'react';
import { AccessibilityInfo, type Text } from 'react-native';

/** Moves the screen reader to the title of something that just opened in place (WCAG 2.4.3). */
export function useFocusOnOpen() {
  const ref = useRef<ComponentRef<typeof Text>>(null);
  useEffect(() => {
    if (ref.current) AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus');
  }, []);
  return ref;
}
