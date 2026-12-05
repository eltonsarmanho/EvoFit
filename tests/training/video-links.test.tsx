import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';

import { VideoLinks } from '@/features/training/components/video-links';

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'opened' })) }));

const open = jest.mocked(WebBrowser.openBrowserAsync);

beforeEach(() => open.mockClear());

describe('TRAIN-64: https links', () => {
  it('shows one "Ver vídeo" button per https address', async () => {
    await render(<VideoLinks urls={['https://example.com/a', 'https://example.com/b']} />);

    expect(screen.getAllByRole('button', { name: 'Ver vídeo' })).toHaveLength(2);
  });

  it('a tap opens that address with openBrowserAsync', async () => {
    await render(<VideoLinks urls={['https://example.com/a', 'https://example.com/b']} />);

    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver vídeo' })[1]);

    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('https://example.com/b');
  });

  it('a failure to open does not crash the screen', async () => {
    open.mockRejectedValueOnce(new Error('no browser'));
    await render(<VideoLinks urls={['https://example.com/a']} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    expect(screen.getByRole('button', { name: 'Ver vídeo' })).toBeTruthy();
  });
});

describe('TRAIN-65: other addresses are ignored', () => {
  it.each(['http://example.com/a', 'javascript:alert(1)', '', '   ', 'ftp://example.com/a', 'example.com/a', 'https://', 'data:text/html,hi'])(
    'ignores "%s" and renders no button',
    async (url) => {
      await render(<VideoLinks urls={[url]} />);

      expect(screen.queryByRole('button', { name: 'Ver vídeo' })).toBeNull();
    },
  );

  it('keeps the https ones among invalid ones', async () => {
    await render(<VideoLinks urls={['http://example.com/a', 'https://example.com/b', 'javascript:alert(1)', '']} />);

    expect(screen.getAllByRole('button', { name: 'Ver vídeo' })).toHaveLength(1);
  });

  it('accepts the scheme in any letter case', async () => {
    await render(<VideoLinks urls={['HTTPS://example.com/a']} />);

    expect(screen.getAllByRole('button', { name: 'Ver vídeo' })).toHaveLength(1);
  });
});

describe('without urls', () => {
  it.each([null, []])('renders nothing for %p', async (urls) => {
    await render(<VideoLinks urls={urls} />);

    expect(screen.toJSON()).toBeNull();
  });
});

it('colors come only from the theme (no hexadecimal in the file)', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/video-links.tsx'), 'utf8');

  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
});
