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
  return { onFailure, props, web: props.webViewProps };
}

describe('VID-02: the player receives the validated id', () => {
  it('passes only the video id, with its own local page and the app origin', async () => {
    const { props } = await renderPlayer();

    expect(props.videoId).toBe(ID);
    expect(props.useLocalHTML).toBe(true);
    expect(props.baseUrlOverride).toBe('https://com.evofit.app');
    expect(props.play).toBe(false);
  });

  it('the id it gets is the one classifyVideoUrl validated, never the raw address', async () => {
    const raw = `https://www.youtube.com/watch?v=${ID}&autoplay=1&list=x#frag`;
    const source = classifyVideoUrl(raw);
    if (source?.kind !== 'youtube') throw new Error('expected a youtube source');

    const { props } = await renderPlayer(jest.fn(), source.id);

    expect(props.videoId).toBe(ID);
    expect(JSON.stringify(props)).not.toContain('autoplay');
    expect(JSON.stringify(props)).not.toContain('watch?v=');
  });

  it('has a 16:9 box and an accessibility label', async () => {
    const { web } = await renderPlayer();

    expect(web.accessibilityLabel).toBe('Vídeo do exercício');
    const style = Object.assign({}, ...[screen.getByTestId('video-player').props.style].flat(Infinity));
    expect(style.aspectRatio).toBeCloseTo(16 / 9);
    expect(style.width).toBe('100%');
  });
});

describe('VID-10: the player is locked down', () => {
  it('turns off file access, popups, mixed content and link previews', async () => {
    const { web } = await renderPlayer();

    expect(web.allowFileAccess).toBe(false);
    expect(web.allowFileAccessFromFileURLs).toBe(false);
    expect(web.allowUniversalAccessFromFileURLs).toBe(false);
    expect(web.javaScriptCanOpenWindowsAutomatically).toBe(false);
    expect(web.setSupportMultipleWindows).toBe(false);
    expect(web.mixedContentMode).toBe('never');
    expect(web.allowsLinkPreview).toBe(false);
    expect(web.originWhitelist).toEqual(['*']);
    expect(web.mediaPlaybackRequiresUserAction).toBe(true);
  });

  it('lets only its own page and the embed of its own id load', async () => {
    const { web } = await renderPlayer();
    const allow = (url: string, isTopFrame: boolean) => web.onShouldStartLoadWithRequest({ url, isTopFrame });

    expect(allow('about:blank', true)).toBe(true);
    expect(allow('https://com.evofit.app/', true)).toBe(true);
    expect(allow(`https://www.youtube.com/embed/${ID}?enablejsapi=1`, false)).toBe(true);
    // Android reports every request as the top frame: the own embed must still get through
    expect(allow(`https://www.youtube.com/embed/${ID}?enablejsapi=1`, true)).toBe(true);
    expect(allow('https://www.youtube.com/', true)).toBe(false);
    expect(allow('https://www.youtube.com/embed/AAAAAAAAAAA', false)).toBe(false);
    expect(allow(`https://www.youtube.com/watch?v=${ID}`, true)).toBe(false);
    expect(allow('https://evil.example/', true)).toBe(false);
    expect(allow('https://lonelycpp.github.io/react-native-youtube-iframe/iframe_v2.html', true)).toBe(false);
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
      ['a third-party https page', 'https://evil.example/'],
    ])('blocks %s and never hands it to Linking', async (_name, url) => {
      expect(await decide(url, true)).toBe(false);
      expect(canOpen).not.toHaveBeenCalled();
      expect(open).not.toHaveBeenCalled();
    });

    it('still lets the own page and the own embed through', async () => {
      expect(await decide('https://com.evofit.app/', true)).toBe(true);
      expect(await decide(`https://www.youtube.com/embed/${ID}?enablejsapi=1`, false)).toBe(true);
      expect(await decide(`https://www.youtube.com/embed/${ID}?enablejsapi=1`, true)).toBe(true);
      expect(open).not.toHaveBeenCalled();
    });
  });

  it('follows the id it was given', async () => {
    const { props, web } = await renderPlayer(jest.fn(), 'AAAAAAAAAAA');

    expect(props.videoId).toBe('AAAAAAAAAAA');
    expect(web.onShouldStartLoadWithRequest({ url: `https://www.youtube.com/embed/${ID}`, isTopFrame: false })).toBe(false);
  });
});

describe('VID-07: load failures are reported', () => {
  it('a player error calls onFailure', async () => {
    const { onFailure, props } = await renderPlayer();

    await act(async () => props.onError('embed_not_allowed'));

    expect(onFailure).toHaveBeenCalledTimes(1);
  });

  it('WebView error and HTTP error call onFailure', async () => {
    const { onFailure, web } = await renderPlayer();

    await act(async () => web.onError({ nativeEvent: {} }));
    await act(async () => web.onHttpError({ nativeEvent: { statusCode: 403 } }));

    expect(onFailure).toHaveBeenCalledTimes(2);
  });

  it('does not report a failure while loading normally, nor after it is ready', async () => {
    jest.useFakeTimers();
    try {
      const { onFailure, props } = await renderPlayer();
      await act(async () => props.onReady());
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
