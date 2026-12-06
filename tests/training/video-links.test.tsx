import fs from 'fs';
import path from 'path';

import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as WebBrowser from 'expo-web-browser';

import { VideoLinks } from '@/features/training/components/video-links';
import { PLAYER_READY_TIMEOUT_MS } from '@/features/training/components/video-player';
import { isOnline } from '@/features/training/connectivity';

jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(() => Promise.resolve({ type: 'opened' })) }));
jest.mock('@/features/training/connectivity', () => ({ isOnline: jest.fn() }));

const open = jest.mocked(WebBrowser.openBrowserAsync);
const online = jest.mocked(isOnline);

beforeEach(() => {
  open.mockClear();
  online.mockReset();
  online.mockReturnValue(true);
});

describe('TRAIN-64 / VID-08: https links that are not YouTube', () => {
  it('shows one "Abrir vídeo" button per https address', async () => {
    await render(<VideoLinks urls={['https://example.com/a', 'https://example.com/b']} />);

    expect(screen.getAllByRole('button', { name: 'Abrir vídeo' })).toHaveLength(2);
  });

  it('a tap opens that address with openBrowserAsync', async () => {
    await render(<VideoLinks urls={['https://example.com/a', 'https://example.com/b']} />);

    await fireEvent.press(screen.getAllByRole('button', { name: 'Abrir vídeo' })[1]);

    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith('https://example.com/b');
  });

  it('opens the normalized address, not the raw text of the field', async () => {
    await render(<VideoLinks urls={['  HTTPS://Example.com/a b  ']} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir vídeo' }));

    expect(open).toHaveBeenCalledWith('https://example.com/a%20b');
  });

  it('a failure to open does not crash the screen', async () => {
    open.mockRejectedValueOnce(new Error('no browser'));
    await render(<VideoLinks urls={['https://example.com/a']} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir vídeo' }));

    expect(screen.getByRole('button', { name: 'Abrir vídeo' })).toBeTruthy();
  });
});

describe('TRAIN-65 / VID-09: other addresses are ignored', () => {
  it.each(['http://example.com/a', 'javascript:alert(1)', '', '   ', 'ftp://example.com/a', 'example.com/a', 'https://', 'data:text/html,hi'])(
    'ignores "%s" and renders no button',
    async (url) => {
      await render(<VideoLinks urls={[url]} />);

      expect(screen.queryAllByRole('button')).toHaveLength(0);
    },
  );

  it('keeps the https ones among invalid ones', async () => {
    await render(<VideoLinks urls={['http://example.com/a', 'https://example.com/b', 'javascript:alert(1)', '']} />);

    expect(screen.getAllByRole('button', { name: 'Abrir vídeo' })).toHaveLength(1);
  });

  it('accepts the scheme in any letter case', async () => {
    await render(<VideoLinks urls={['HTTPS://example.com/a']} />);

    expect(screen.getAllByRole('button', { name: 'Abrir vídeo' })).toHaveLength(1);
  });
});

describe('without urls', () => {
  it.each([null, []])('renders nothing for %p', async (urls) => {
    await render(<VideoLinks urls={urls} />);

    expect(screen.toJSON()).toBeNull();
  });
});

const ID = 'dQw4w9WgXcQ';
const ID2 = 'AAAAAAAAAAA';
const YT = `https://youtu.be/${ID}`;
const YT2 = `https://www.youtube.com/watch?v=${ID2}`;
const player = () => screen.queryByTestId('youtube-player');

describe('VID-01: one "Ver vídeo" button per YouTube address', () => {
  it('shows "Ver vídeo" for each YouTube address and "Abrir vídeo" for another https one', async () => {
    await render(<VideoLinks urls={[YT, 'https://example.com/a', YT2]} />);

    expect(screen.getAllByRole('button', { name: 'Ver vídeo' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: 'Abrir vídeo' })).toHaveLength(1);
  });

  it('shows one button per occurrence of a repeated address', async () => {
    await render(<VideoLinks urls={[YT, YT]} />);

    expect(screen.getAllByRole('button', { name: 'Ver vídeo' })).toHaveLength(2);
  });

  it('a YouTube address without a valid id is a plain https address (Abrir vídeo)', async () => {
    await render(<VideoLinks urls={['https://www.youtube.com/watch?v=short']} />);

    expect(screen.queryByRole('button', { name: 'Ver vídeo' })).toBeNull();
    expect(screen.getAllByRole('button', { name: 'Abrir vídeo' })).toHaveLength(1);
  });

  it('a YouTube address that is not https gets no button (VID-09)', async () => {
    await render(<VideoLinks urls={[`http://youtu.be/${ID}`]} />);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('does not open the browser for a YouTube address', async () => {
    await render(<VideoLinks urls={[YT]} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    expect(open).not.toHaveBeenCalled();
  });
});

describe('VID-02 / VID-03: open and close the player', () => {
  it('online, "Ver vídeo" mounts the embed player and the label becomes "Fechar vídeo"', async () => {
    await render(<VideoLinks urls={[YT]} />);
    expect(player()).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    expect(player()?.props.videoId).toBe(ID);
    expect(screen.getByRole('button', { name: 'Fechar vídeo' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Ver vídeo' })).toBeNull();
  });

  it('"Fechar vídeo" removes the player and the label returns to "Ver vídeo"', async () => {
    await render(<VideoLinks urls={[YT]} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Fechar vídeo' }));

    expect(player()).toBeNull();
    expect(screen.getByRole('button', { name: 'Ver vídeo' })).toBeTruthy();
  });

  it('can be opened again after closing', async () => {
    await render(<VideoLinks urls={[YT]} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar vídeo' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    expect(player()).toBeTruthy();
  });
});

describe('VID-05: opening another address replaces the player', () => {
  it('shows a single player for the new address and flips the labels', async () => {
    await render(<VideoLinks urls={[YT, YT2]} />);
    await fireEvent.press(screen.getAllByRole('button', { name: 'Ver vídeo' })[0]);

    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    expect(screen.getAllByTestId('youtube-player')).toHaveLength(1);
    expect(player()?.props.videoId).toBe(ID2);
    expect(screen.getAllByRole('button', { name: 'Ver vídeo' })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Fechar vídeo' })).toHaveLength(1);
  });
});

describe('VID-06: offline', () => {
  it('shows "Vídeo precisa de internet." and does not mount the player', async () => {
    online.mockReturnValue(false);
    await render(<VideoLinks urls={[YT]} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    expect(screen.getByText('Vídeo precisa de internet.')).toBeTruthy();
    expect(player()).toBeNull();
    expect(screen.getByRole('button', { name: 'Ver vídeo' })).toBeTruthy();
  });

  it('the message is gone once the video opens online', async () => {
    online.mockReturnValue(false);
    await render(<VideoLinks urls={[YT]} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    online.mockReturnValue(true);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    expect(screen.queryByText('Vídeo precisa de internet.')).toBeNull();
    expect(player()).toBeTruthy();
  });

  it('an external address still opens in the browser while offline', async () => {
    online.mockReturnValue(false);
    await render(<VideoLinks urls={['https://example.com/a']} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir vídeo' }));

    expect(open).toHaveBeenCalledWith('https://example.com/a');
  });
});

describe('VID-07: player failure', () => {
  const MESSAGE = 'Não foi possível carregar o vídeo (código 101).';
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  async function openAndFail(code = 101) {
    await render(<VideoLinks urls={[YT]} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));
    const { player: fake } = screen.getByTestId('youtube-player').props;
    await act(async () => fake.emit('error', { code, message: 'x' }));
  }

  it('a player error shows the message with its code and "Abrir vídeo", and unmounts the player', async () => {
    await openAndFail(101);

    expect(screen.getByText('Não foi possível carregar o vídeo (código 101).')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Abrir vídeo' })).toBeTruthy();
    expect(player()).toBeNull();
  });

  it.each([100, 101, 150, 152, 153, 1001])('the player error %s shows its code', async (code) => {
    await openAndFail(code);

    expect(screen.getByText(`Não foi possível carregar o vídeo (código ${code}).`)).toBeTruthy();
  });

  it('a player error shows the fallback at once, without waiting for the 20 s', async () => {
    jest.useFakeTimers();
    try {
      await openAndFail(153);

      expect(screen.getByText('Não foi possível carregar o vídeo (código 153).')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Abrir vídeo' })).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
  });

  it('without "ready" in 20 s the card shows the message without a code and "Abrir vídeo"', async () => {
    jest.useFakeTimers();
    try {
      await render(<VideoLinks urls={[YT]} />);
      await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

      expect(PLAYER_READY_TIMEOUT_MS).toBe(20_000);
      await act(async () => jest.advanceTimersByTime(19_999));
      expect(screen.queryByText('Não foi possível carregar o vídeo (sem código).')).toBeNull();
      await act(async () => jest.advanceTimersByTime(1));

      expect(screen.getByText('Não foi possível carregar o vídeo (sem código).')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Abrir vídeo' })).toBeTruthy();
      expect(player()).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('"Abrir vídeo" opens the address in the system browser', async () => {
    await openAndFail();

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir vídeo' }));

    expect(open).toHaveBeenCalledTimes(1);
    expect(open).toHaveBeenCalledWith(YT);
  });

  it('opening the video again clears the failure', async () => {
    await openAndFail();
    expect(screen.getByText(MESSAGE)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    expect(screen.queryByText(MESSAGE)).toBeNull();
    expect(player()).toBeTruthy();
  });
});

describe('VID-04: an inactive card closes its video', () => {
  it('active = false unmounts the player', async () => {
    const view = await render(<VideoLinks urls={[YT]} active />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));
    expect(player()).toBeTruthy();

    await view.rerender(<VideoLinks urls={[YT]} active={false} />);

    expect(player()).toBeNull();
    expect(screen.getByRole('button', { name: 'Ver vídeo' })).toBeTruthy();
  });

  it('stays closed when the card becomes active again', async () => {
    const view = await render(<VideoLinks urls={[YT]} active />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));
    await view.rerender(<VideoLinks urls={[YT]} active={false} />);

    await view.rerender(<VideoLinks urls={[YT]} active />);

    expect(player()).toBeNull();
  });

  it('active defaults to true', async () => {
    await render(<VideoLinks urls={[YT]} />);

    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));

    expect(player()).toBeTruthy();
  });
});

describe('VID-10: the player of the component only gets the embed of the opened id', () => {
  it('the request guard accepts that embed and refuses another video', async () => {
    await render(<VideoLinks urls={[YT]} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ver vídeo' }));
    const { onShouldStartLoadWithRequest } = screen.getByTestId('youtube-player').props.webViewProps;

    expect(onShouldStartLoadWithRequest({ url: `https://www.youtube.com/embed/${ID}`, isTopFrame: false })).toBe(true);
    expect(onShouldStartLoadWithRequest({ url: `https://www.youtube.com/embed/${ID2}`, isTopFrame: false })).toBe(false);
  });
});

it('colors come only from the theme (no hexadecimal in the file)', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/video-links.tsx'), 'utf8');

  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
});
