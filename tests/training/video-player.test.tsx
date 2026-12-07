import fs from 'fs';
import path from 'path';

import { act, render, screen } from '@testing-library/react-native';
import { Linking } from 'react-native';
import { createOnShouldStartLoadWithRequest } from 'react-native-webview/lib/WebViewShared';

import { PLAYER_READY_TIMEOUT_MS, VideoPlayer } from '@/features/training/components/video-player';
import { classifyVideoUrl } from '@/features/training/domain/video';

const ID = 'dQw4w9WgXcQ';

async function renderPlayer(onFailure = jest.fn(), id = ID) {
  await render(<VideoPlayer id={id} onFailure={onFailure} />);
  const props = screen.getByTestId('youtube-player').props;
  const emit = (type: string, data?: unknown) => act(async () => props.player.emit(type, data));
  return { onFailure, props, player: props.player, web: props.webViewProps, emit };
}

describe('VID-02: the player receives the validated id', () => {
  it('passes only the video id, with the inline page, the YouTube controls and no autoplay', async () => {
    const { props, player } = await renderPlayer();

    expect(player.videoId).toBe(ID);
    expect(props.useInlineHtml).toBe(true);
    expect(props.webViewUrl).toBeUndefined();
    expect(player.config).toEqual({ autoplay: false, controls: true, playsinline: true, rel: false, muted: false });
  });

  it('the id it gets is the one classifyVideoUrl validated, never the raw address', async () => {
    const raw = `https://www.youtube.com/watch?v=${ID}&autoplay=1&list=x#frag`;
    const source = classifyVideoUrl(raw);
    if (source?.kind !== 'youtube') throw new Error('expected a youtube source');

    const { player, props } = await renderPlayer(jest.fn(), source.id);

    expect(player.videoId).toBe(ID);
    expect(JSON.stringify({ ...props, player: undefined, ...player })).not.toContain('watch?v=');
    expect(JSON.stringify(player.config)).not.toContain('list');
  });

  it('has a 16:9 box and an accessibility label', async () => {
    const { web } = await renderPlayer();

    expect(web.accessibilityLabel).toBe('Vídeo do exercício');
    const style = Object.assign({}, ...[screen.getByTestId('video-player').props.style].flat(Infinity));
    expect(style.aspectRatio).toBeCloseTo(16 / 9);
    expect(style.width).toBe('100%');
  });

  it('destroys the player when it is closed', async () => {
    const { player } = await renderPlayer();

    await screen.unmount();

    expect(player.destroy).toHaveBeenCalledTimes(1);
  });
});

describe('VID-10: the player is locked down', () => {
  it('turns off file access, popups and mixed content', async () => {
    const { web } = await renderPlayer();

    expect(web.allowFileAccess).toBe(false);
    expect(web.allowFileAccessFromFileURLs).toBe(false);
    expect(web.allowUniversalAccessFromFileURLs).toBe(false);
    expect(web.javaScriptCanOpenWindowsAutomatically).toBe(false);
    expect(web.setSupportMultipleWindows).toBe(false);
    expect(web.mixedContentMode).toBe('never');
    expect(web.originWhitelist).toEqual(['*']);
  });

  it('lets only its own page and the embed of its own id load', async () => {
    const { web } = await renderPlayer();
    const allow = (url: string, isTopFrame: boolean) => web.onShouldStartLoadWithRequest({ url, isTopFrame });

    expect(allow('about:blank', true)).toBe(true);
    expect(allow('https://localhost/', true)).toBe(true);
    expect(allow(`https://www.youtube.com/embed/${ID}?enablejsapi=1`, false)).toBe(true);
    // Android reports every request as the top frame: the own embed must still get through
    expect(allow(`https://www.youtube.com/embed/${ID}?enablejsapi=1`, true)).toBe(true);
    expect(allow('https://www.youtube.com/', true)).toBe(false);
    expect(allow('https://www.youtube.com/embed/AAAAAAAAAAA', false)).toBe(false);
    expect(allow(`https://www.youtube.com/watch?v=${ID}`, true)).toBe(false);
    expect(allow('https://evil.example/', true)).toBe(false);
    expect(allow('https://react-native-youtube-bridge.pages.dev/?videoId=x', true)).toBe(false);
    expect(allow('javascript:alert(1)', true)).toBe(false);
  });

  // The real WebView first checks `originWhitelist` and only then calls our filter: a URL outside the list
  // goes to `Linking.openURL` without ever reaching `isAllowedPlayerRequest`. Runs the package's own logic.
  describe('through the WebView whitelist stage', () => {
    let canOpen: jest.SpyInstance;
    let open: jest.SpyInstance;
    beforeEach(() => {
      canOpen = jest.spyOn(Linking, 'canOpenURL').mockResolvedValue(true);
      open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    });
    afterEach(() => jest.restoreAllMocks());

    async function decide(url: string, isTopFrame: boolean) {
      const { web } = await renderPlayer();
      const loadRequest = jest.fn();
      createOnShouldStartLoadWithRequest(loadRequest, web.originWhitelist, web.onShouldStartLoadWithRequest)({
        nativeEvent: { url, isTopFrame, lockIdentifier: 1 },
      } as never);
      await act(async () => undefined);
      return loadRequest.mock.calls[0][0] as boolean;
    }

    it.each([
      ['http:', `http://www.youtube.com/embed/${ID}`],
      ['intent:', `intent://youtu.be/${ID}#Intent;scheme=https;end`],
      ['the YouTube app scheme', `vnd.youtube://${ID}`],
      ['a YouTube watch page (the package default opens it in the YouTube app)', `https://www.youtube.com/watch?v=${ID}`],
      ['a third-party https page', 'https://evil.example/'],
    ])('blocks %s and never hands it to Linking', async (_name, url) => {
      expect(await decide(url, true)).toBe(false);
      expect(canOpen).not.toHaveBeenCalled();
      expect(open).not.toHaveBeenCalled();
    });

    it('still lets the own page and the own embed through', async () => {
      expect(await decide('https://localhost/', true)).toBe(true);
      expect(await decide(`https://www.youtube.com/embed/${ID}?enablejsapi=1`, false)).toBe(true);
      expect(await decide(`https://www.youtube.com/embed/${ID}?enablejsapi=1`, true)).toBe(true);
      expect(open).not.toHaveBeenCalled();
    });
  });

  it('follows the id it was given', async () => {
    const { player, web } = await renderPlayer(jest.fn(), 'AAAAAAAAAAA');

    expect(player.videoId).toBe('AAAAAAAAAAA');
    expect(web.onShouldStartLoadWithRequest({ url: `https://www.youtube.com/embed/${ID}`, isTopFrame: false })).toBe(false);
  });
});

describe('VID-07: load failures are reported', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  // Every error goes straight to the fallback: waiting 20 s for a player that already said it will not
  // play only delays "Abrir vídeo" (101/150/152/153 embed not allowed, 100 unavailable, 1001 WebView).
  it.each([
    [100, '100'],
    [101, '101'],
    [150, '150'],
    [152, '152'],
    [153, '153'],
    [1001, '1001'],
    [-2, '-2'],
  ])('the player error %p calls onFailure at once with its code, without waiting for the 20 s', async (code, shown) => {
    jest.useFakeTimers();
    try {
      const { onFailure, emit } = await renderPlayer();

      await emit('error', { code, message: 'x' });

      expect(onFailure).toHaveBeenCalledTimes(1);
      expect(onFailure).toHaveBeenCalledWith({ code: shown, log: shown });
    } finally {
      jest.useRealTimers();
    }
  });

  it('an error without a usable code still goes to the fallback, with no code', async () => {
    const { onFailure, emit } = await renderPlayer();

    await emit('error', { code: 'https://evil.example/', message: 'x' });
    await emit('error', undefined);

    expect(onFailure).toHaveBeenCalledTimes(2);
    expect(onFailure).toHaveBeenNthCalledWith(1, { code: null, log: 'desconhecido' });
    expect(onFailure).toHaveBeenNthCalledWith(2, { code: null, log: 'desconhecido' });
  });

  describe('the development diagnostic', () => {
    const logged = () => warn.mock.calls.map((call) => call.join(' '));

    it('logs one line per error, with the code and no address, id or payload', async () => {
      const { emit } = await renderPlayer();

      await emit('error', { code: 101, message: `https://evil.example/${ID}` });

      expect(logged()).toEqual(['[video] erro 101']);
      expect(logged().join('')).not.toMatch(new RegExp(`${ID}|youtube|evil|://`, 'i'));
    });

    it('logs the timeout', async () => {
      jest.useFakeTimers();
      try {
        await renderPlayer();
        await act(async () => jest.advanceTimersByTime(PLAYER_READY_TIMEOUT_MS));

        expect(logged()).toEqual(['[video] erro timeout']);
      } finally {
        jest.useRealTimers();
      }
    });

    it('logs nothing outside development', async () => {
      const dev = (globalThis as { __DEV__?: boolean }).__DEV__;
      (globalThis as { __DEV__?: boolean }).__DEV__ = false;
      try {
        const { emit } = await renderPlayer();
        await emit('error', { code: 101 });
      } finally {
        (globalThis as { __DEV__?: boolean }).__DEV__ = dev;
      }

      expect(warn).not.toHaveBeenCalled();
    });
  });

  it('does not report a failure while loading normally, nor after it is ready', async () => {
    jest.useFakeTimers();
    try {
      const { onFailure, emit } = await renderPlayer();
      await emit('ready', {});
      await act(async () => jest.advanceTimersByTime(PLAYER_READY_TIMEOUT_MS * 2));

      expect(onFailure).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('reports a failure when the player never becomes ready', async () => {
    jest.useFakeTimers();
    try {
      const { onFailure } = await renderPlayer();
      await act(async () => jest.advanceTimersByTime(PLAYER_READY_TIMEOUT_MS - 1));
      expect(onFailure).not.toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTime(1));

      expect(onFailure).toHaveBeenCalledTimes(1);
      expect(onFailure).toHaveBeenCalledWith({ code: null, log: 'timeout' });
    } finally {
      jest.useRealTimers();
    }
  });

  it('reports to the latest onFailure when the parent changes it between renders', async () => {
    jest.useFakeTimers();
    try {
      const first = jest.fn();
      const latest = jest.fn();
      const view = await render(<VideoPlayer id={ID} onFailure={first} />);
      await view.rerender(<VideoPlayer id={ID} onFailure={latest} />);

      await act(async () => screen.getByTestId('youtube-player').props.player.emit('error', { code: 101 }));
      await act(async () => jest.advanceTimersByTime(PLAYER_READY_TIMEOUT_MS));

      expect(first).not.toHaveBeenCalled();
      expect(latest).toHaveBeenCalledWith(expect.objectContaining({ code: '101' }));
      expect(latest).toHaveBeenCalledWith({ code: null, log: 'timeout' });
    } finally {
      jest.useRealTimers();
    }
  });

  it('stops waiting when the player is closed', async () => {
    jest.useFakeTimers();
    try {
      const onFailure = jest.fn();
      await render(<VideoPlayer id={ID} onFailure={onFailure} />);
      await screen.unmount();
      await act(async () => jest.advanceTimersByTime(PLAYER_READY_TIMEOUT_MS * 2));

      expect(onFailure).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});

it('colors come only from the theme (no hexadecimal in the file)', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/video-player.tsx'), 'utf8');

  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
});

describe('VID-07: the failure callback of the latest render', () => {
  it.each([
    ['a player error', async (emit: (type: string, data?: unknown) => Promise<void>) => emit('error', { code: 101 })],
    ['the ready timeout', async () => act(async () => jest.advanceTimersByTime(PLAYER_READY_TIMEOUT_MS))],
  ])('%s reports to the new onFailure, not to the old one', async (_name, fail) => {
    jest.useFakeTimers();
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const first = jest.fn();
      const second = jest.fn();
      const { emit } = await renderPlayer(first);
      await screen.rerender(<VideoPlayer id={ID} onFailure={second} />);

      await fail(emit);

      expect(second).toHaveBeenCalledTimes(1);
      expect(first).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
      jest.restoreAllMocks();
    }
  });
});
