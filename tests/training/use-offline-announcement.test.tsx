import { renderHook } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';

import { useOfflineAnnouncement } from '@/features/training/use-offline-announcement';

let mockOnline = true;
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline }));

it('HARD-07: says that the connection is gone once, when it goes', async () => {
  const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
  announce.mockReset();
  const view = await renderHook(() => useOfflineAnnouncement());
  expect(announce).not.toHaveBeenCalled();

  mockOnline = false;
  await view.rerender(undefined);
  await view.rerender(undefined);

  expect(announce.mock.calls).toEqual([['Sem conexão.']]);
});
