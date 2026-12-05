import { readFileSync } from 'fs';
import { join } from 'path';

import { zoneChip } from '@/features/diary/domain/zones';

describe('DIARY-07, DIARY-08: zoneChip', () => {
  it.each([0, 1, 2, 3, 4, 5])('"Zona %i" becomes Z%i with its zone token', (n) => {
    expect(zoneChip(`Zona ${n}`)).toEqual({ label: `Z${n}`, token: `zone${n}` });
  });

  it('"Sem FC" becomes S/FC with a neutral token', () => {
    expect(zoneChip('Sem FC')).toEqual({ label: 'S/FC', token: 'border' });
  });

  it.each(['Zona 6', 'Zona 10', 'zona 3', 'Zona', 'Zona 3 ', 'sem fc', 'Z3', ''])(
    'any other value (%j) has no chip',
    (value) => {
      expect(zoneChip(value)).toBeNull();
    },
  );

  it('null and undefined have no chip', () => {
    expect(zoneChip(null)).toBeNull();
    expect(zoneChip(undefined)).toBeNull();
  });

  it('the module holds no hex color (DIARY-08)', () => {
    const source = readFileSync(join(__dirname, '../../src/features/diary/domain/zones.ts'), 'utf8');
    expect(source).not.toMatch(/#[0-9A-Fa-f]{3,8}\b/);
  });
});
