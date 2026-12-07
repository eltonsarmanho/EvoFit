import fs from 'fs';
import path from 'path';

import { act, render, screen } from '@testing-library/react-native';

import { VideoPlayer } from '@/features/training/components/video-player';

// The real package (not the global mock of tests/setup-youtube.js); only the native WebView is replaced.
jest.unmock('react-native-youtube-bridge');
jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  const WebView = React.forwardRef((props: object, ref: React.Ref<unknown>) => {
    React.useImperativeHandle(ref, () => ({ injectJavaScript: jest.fn() }));
    return <View testID="webview" {...props} />;
  });
  return { __esModule: true, WebView, default: WebView };
});

const bridge = jest.requireActual('react-native-youtube-bridge');
const pkgDir = path.join(__dirname, '../../node_modules/react-native-youtube-bridge');
const ID = 'dQw4w9WgXcQ';
const webView = () => screen.getByTestId('webview').props;
const message = (data: object) => act(async () => webView().onMessage({ nativeEvent: { data: JSON.stringify(data) } }));

describe('react-native-youtube-bridge: the surface the app uses (G3)', () => {
  it('is pinned to an exact version in package.json and matches the installed one', () => {
    const declared = JSON.parse(fs.readFileSync(path.join(__dirname, '../../package.json'), 'utf8')).dependencies;
    const installed = JSON.parse(fs.readFileSync(path.join(pkgDir, 'package.json'), 'utf8')).version;

    expect(declared['react-native-youtube-bridge']).toBe('2.2.4');
    expect(installed).toBe('2.2.4');
  });

  it('exports the components, hooks and player states used', () => {
    expect(typeof bridge.YoutubeView).toBe('function');
    expect(typeof bridge.useYouTubePlayer).toBe('function');
    expect(typeof bridge.useYouTubeEvent).toBe('function');
    expect(bridge.PlayerState).toMatchObject({ PLAYING: 1, PAUSED: 2 });
  });

  it('declares the YoutubeView props, events and player options the app passes', () => {
    const types = fs.readFileSync(path.join(pkgDir, 'lib/typescript/types/youtube.d.ts'), 'utf8');
    const core = fs.readFileSync(path.join(__dirname, '../../node_modules/@react-native-youtube-bridge/core/dist/index.d.mts'), 'utf8');

    for (const prop of ['player', 'useInlineHtml', 'width', 'height', 'webViewProps']) expect(types).toMatch(new RegExp(`\\b${prop}\\??:`));
    for (const option of ['autoplay', 'controls', 'playsinline', 'rel', 'muted']) expect(core).toMatch(new RegExp(`\\b${option}\\??:`));
    expect(core).toMatch(/\bready:/);
    expect(core).toMatch(/\berror:/);
  });
});

describe('react-native-youtube-bridge: behaviour the player relies on (G3)', () => {
  it('loads its own inline page on the default origin, never a third-party page', async () => {
    await render(<VideoPlayer id={ID} onFailure={jest.fn()} />);

    const { source } = webView();
    expect(source.uri).toBeUndefined();
    expect(source.baseUrl).toBe('https://localhost/');
    expect(source.html).toContain(ID);
    expect(source.html).toContain('playsinline');
    expect(JSON.stringify(source)).not.toContain('pages.dev');
  });

  it('the app filter and flags override the ones of the package', async () => {
    await render(<VideoPlayer id={ID} onFailure={jest.fn()} />);

    const props = webView();
    expect(props.onShouldStartLoadWithRequest({ url: `https://www.youtube.com/watch?v=${ID}`, isTopFrame: true })).toBe(false);
    expect(props.onShouldStartLoadWithRequest({ url: `https://www.youtube.com/embed/${ID}`, isTopFrame: false })).toBe(true);
    expect(props.mixedContentMode).toBe('never');
    expect(props.allowsInlineMediaPlayback).toBe(true);
  });

  it('VID-12: the WebView accepts and keeps no cookies', async () => {
    await render(<VideoPlayer id={ID} onFailure={jest.fn()} />);

    const props = webView();
    expect(props.incognito).toBe(true);
    expect(props.thirdPartyCookiesEnabled).toBe(false);
    expect(props.sharedCookiesEnabled).toBe(false);
    // Android keeps DOM storage and the cache unless told not to: `incognito` alone does not cover them.
    expect(props.domStorageEnabled).toBe(false);
    expect(props.cacheEnabled).toBe(false);
  });

  it('a "ready" message from the page is the ready of the player (no timeout failure)', async () => {
    jest.useFakeTimers();
    try {
      const onFailure = jest.fn();
      await render(<VideoPlayer id={ID} onFailure={onFailure} />);

      await message({ type: 'ready', playerInfo: {} });
      await act(async () => jest.advanceTimersByTime(60_000));

      expect(onFailure).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('an "error" message with a code reaches onFailure with that code', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const onFailure = jest.fn();
    await render(<VideoPlayer id={ID} onFailure={onFailure} />);

    await message({ type: 'error', error: { code: 101, message: 'x' } });

    expect(onFailure).toHaveBeenCalledWith(expect.objectContaining({ code: '101' }));
    jest.restoreAllMocks();
  });

  it('a message that is not JSON becomes the error 1000 of the package', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const onFailure = jest.fn();
    await render(<VideoPlayer id={ID} onFailure={onFailure} />);

    await act(async () => webView().onMessage({ nativeEvent: { data: 'not json' } }));

    expect(onFailure).toHaveBeenCalledWith(expect.objectContaining({ code: '1000' }));
    jest.restoreAllMocks();
  });
});
