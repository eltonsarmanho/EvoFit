import fs from 'fs';
import path from 'path';

import { render, screen } from '@testing-library/react-native';

import { OfflineBanner } from '@/features/training/components/offline-banner';

let mockOnline = true;
jest.mock('@/features/training/connectivity', () => ({ useIsOnline: () => mockOnline }));

const MESSAGE = 'Sem conexão. Seus registros ficam no aparelho e são enviados quando a conexão voltar.';

describe('TRAIN-35: OfflineBanner', () => {
  it('without a connection shows the notice', async () => {
    mockOnline = false;
    await render(<OfflineBanner />);

    expect(screen.getByText(MESSAGE)).toBeTruthy();
  });

  it('with a connection renders nothing', async () => {
    mockOnline = true;
    await render(<OfflineBanner />);

    expect(screen.queryByText(MESSAGE)).toBeNull();
    expect(screen.toJSON()).toBeNull();
  });

  it('colors come only from the theme (no hexadecimal in the file)', () => {
    const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/offline-banner.tsx'), 'utf8');

    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
    expect(source).toContain('useTheme');
  });
});
