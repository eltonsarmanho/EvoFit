import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { HowToRead } from '@/components/ui/how-to-read';
import { palette } from '@/theme/tokens';

const LONG = `${'Texto longo da explicação que precisa quebrar linha sem ser cortado. '.repeat(8)}\n\nSegundo parágrafo.`;

describe('HowToRead (ECL-03)', () => {
  it('starts closed: the button says "Como ler", is not expanded and the text is not shown', async () => {
    await render(<HowToRead text="Explicação." />);

    const button = screen.getByRole('button', { name: 'Como ler' });
    expect(button.props.accessibilityState.expanded).toBe(false);
    expect(screen.getByText('Como ler')).toBeTruthy();
    expect(screen.queryByText('Explicação.')).toBeNull();
  });

  it('a tap opens the text and sets expanded; a second tap closes it again', async () => {
    await render(<HowToRead text="Explicação." />);

    await fireEvent.press(screen.getByRole('button', { name: 'Como ler' }));
    expect(screen.getByText('Explicação.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Como ler' }).props.accessibilityState.expanded).toBe(true);

    await fireEvent.press(screen.getByRole('button', { name: 'Como ler' }));
    expect(screen.queryByText('Explicação.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Como ler' }).props.accessibilityState.expanded).toBe(false);
  });

  it('adds the subject to the label read by the screen reader', async () => {
    await render(<HowToRead text="x" subject="esforço dos seus treinos" />);

    expect(screen.getByRole('button', { name: 'Como ler: esforço dos seus treinos' })).toBeTruthy();
  });

  it('has a touch target of at least 44 pt', async () => {
    await render(<HowToRead text="x" />);

    expect(StyleSheet.flatten(screen.getByRole('button').props.style).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('writes a long text whole: no line limit, line breaks kept', async () => {
    await render(<HowToRead text={LONG} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Como ler' }));

    const text = screen.getByText(LONG);
    expect(text.props.numberOfLines).toBeUndefined();
    expect(text.props.children).toContain('\n\nSegundo parágrafo.');
  });

  it('paints with theme tokens: no literal color in the source', async () => {
    await render(<HowToRead text="Explicação." />);
    await fireEvent.press(screen.getByRole('button', { name: 'Como ler' }));

    expect(StyleSheet.flatten(screen.getByText('Como ler').props.style).color).toBe(palette.light.primary);
    expect(StyleSheet.flatten(screen.getByText('Explicação.').parent?.props.style).backgroundColor).toBe(palette.light.surfaceMuted);
    const source = fs.readFileSync(path.join(__dirname, '../../src/components/ui/how-to-read.tsx'), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(source).not.toMatch(/(rgb|hsl)a?\(/);
    expect(source).toContain('useTheme');
  });
});
