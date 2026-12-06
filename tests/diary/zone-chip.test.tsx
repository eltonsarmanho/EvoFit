import fs from 'fs';
import path from 'path';

import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { ZoneChip } from '@/features/diary/components/zone-chip';
import { palette } from '@/theme/tokens';

describe('DIARY-07: chip text', () => {
  it.each([0, 1, 2, 3, 4, 5])('"Zona %i" shows Z%i', async (n) => {
    await render(<ZoneChip zone={`Zona ${n}`} />);

    expect(screen.getByText(`Z${n}`)).toBeTruthy();
  });

  it('"Sem FC" shows S/FC', async () => {
    await render(<ZoneChip zone="Sem FC" />);

    expect(screen.getByText('S/FC')).toBeTruthy();
  });

  it.each([['Zona 6'], ['zona 3'], ['Z3'], [''], [null], [undefined]])('invalid value %p renders nothing', async (value) => {
    await render(<ZoneChip zone={value} />);

    expect(screen.toJSON()).toBeNull();
  });
});

describe('DIARY-08, DIARY-09: look and accessibility', () => {
  it('the border uses the zone token and the text uses the "text" token (light theme)', async () => {
    await render(<ZoneChip zone="Zona 3" />);

    const chip = screen.getByLabelText('Zona 3');
    const style = StyleSheet.flatten(chip.props.style);
    expect(style.borderColor).toBe(palette.light.zone3);
    expect(style.backgroundColor).toBe(palette.light.surfaceMuted);
    expect(StyleSheet.flatten(screen.getByText('Z3').props.style).color).toBe(palette.light.text);
  });

  it('each zone uses its own token', async () => {
    await render(<ZoneChip zone="Zona 5" />);

    expect(StyleSheet.flatten(screen.getByLabelText('Zona 5').props.style).borderColor).toBe(palette.light.zone5);
  });

  it('exposes "Zona 3" to screen readers and "Sem FC" for S/FC', async () => {
    await render(<ZoneChip zone="Zona 3" />);
    expect(screen.getByLabelText('Zona 3')).toBeTruthy();

    await render(<ZoneChip zone="Sem FC" />);
    expect(screen.getByLabelText('Sem FC')).toBeTruthy();
  });

  it('colors come only from the theme (no hexadecimal in the file)', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/diary/components/zone-chip.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});
