import { render, screen } from '@testing-library/react-native';

import { SegmentedControl } from '@/components/ui/segmented-control';

const options = [
  { id: 7, label: '7 dias' },
  { id: 30, label: '30 dias' },
] as const;

describe('SegmentedControl (EVO-21)', () => {
  it('reads as a tab list whose options are tabs with the selected state', async () => {
    await render(<SegmentedControl options={options} value={30} onChange={jest.fn()} />);

    expect(screen.toJSON()).toMatchObject({ props: { accessibilityRole: 'tablist' } });
    expect(screen.getByRole('tab', { name: '30 dias' }).props.accessibilityState.selected).toBe(true);
    expect(screen.getByRole('tab', { name: '7 dias' }).props.accessibilityState.selected).toBe(false);
  });

  it('gives every option a target of at least 44 pt', async () => {
    await render(<SegmentedControl options={options} value={7} onChange={jest.fn()} />);

    for (const tab of screen.getAllByRole('tab')) expect(tab).toHaveStyle({ minHeight: 44 });
  });
});
