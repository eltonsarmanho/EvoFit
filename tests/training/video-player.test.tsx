import fs from 'fs';
import path from 'path';

import { fireEvent, render, screen } from '@testing-library/react-native';

import { VideoPlayer } from '@/features/training/components/video-player';

const ID = 'dQw4w9WgXcQ';
const EMBED = `https://www.youtube-nocookie.com/embed/${ID}`;

async function renderPlayer(onFailure = jest.fn()) {
  await render(<VideoPlayer id={ID} onFailure={onFailure} />);
  return { onFailure, props: screen.getByTestId('webview').props };
}

describe('VID-02: the player loads the embed address', () => {
  it('loads exactly the canonical embed of the id, with the locked-down settings', async () => {
    const { props } = await renderPlayer();

    expect(props.source).toEqual({ uri: EMBED });
    expect(props.originWhitelist).toEqual(['https://*']);
    expect(props.javaScriptEnabled).toBe(true);
    expect(props.allowsFullscreenVideo).toBe(true);
    expect(props.mediaPlaybackRequiresUserAction).toBe(true);
    expect(props.setSupportMultipleWindows).toBe(false);
  });

  it('has a 16:9 box and an accessibility label', async () => {
    await render(<VideoPlayer id={ID} onFailure={jest.fn()} />);

    expect(screen.getByLabelText('Vídeo do exercício')).toBeTruthy();
    const style = Object.assign({}, ...[screen.getByTestId('video-player').props.style].flat(Infinity));
    expect(style.aspectRatio).toBeCloseTo(16 / 9);
    expect(style.width).toBe('100%');
  });
});

describe('VID-10: the player is locked to its own embed', () => {
  it('turns off file access, popups, mixed content and link previews', async () => {
    const { props } = await renderPlayer();

    expect(props.allowFileAccess).toBe(false);
    expect(props.allowFileAccessFromFileURLs).toBe(false);
    expect(props.allowUniversalAccessFromFileURLs).toBe(false);
    expect(props.javaScriptCanOpenWindowsAutomatically).toBe(false);
    expect(props.mixedContentMode).toBe('never');
    expect(props.allowsLinkPreview).toBe(false);
    expect(props.allowsInlineMediaPlayback).toBe(true);
  });

  it('lets the load continue only for the embed of the id and about:blank', async () => {
    const { props } = await renderPlayer();
    const allow = (url: string) => props.onShouldStartLoadWithRequest({ url });

    expect(allow(EMBED)).toBe(true);
    expect(allow('about:blank')).toBe(true);
    expect(allow('https://www.youtube-nocookie.com/embed/AAAAAAAAAAA')).toBe(false);
    expect(allow(`https://www.youtube.com/watch?v=${ID}`)).toBe(false);
    expect(allow('https://evil.example/')).toBe(false);
    expect(allow(`http://www.youtube-nocookie.com/embed/${ID}`)).toBe(false);
    expect(allow('javascript:alert(1)')).toBe(false);
    expect(allow(`https://www.youtube-nocookie.com.evil.com/embed/${ID}`)).toBe(false);
  });

  it('follows the id it was given', async () => {
    await render(<VideoPlayer id="AAAAAAAAAAA" onFailure={jest.fn()} />);
    const { props } = screen.getByTestId('webview');

    expect(props.source).toEqual({ uri: 'https://www.youtube-nocookie.com/embed/AAAAAAAAAAA' });
    expect(props.onShouldStartLoadWithRequest({ url: EMBED })).toBe(false);
  });
});

describe('VID-07: load failures are reported', () => {
  it('onError calls onFailure', async () => {
    const { onFailure } = await renderPlayer();

    await fireEvent(screen.getByTestId('webview'), 'error', { nativeEvent: {} });

    expect(onFailure).toHaveBeenCalledTimes(1);
  });

  it('onHttpError calls onFailure', async () => {
    const { onFailure } = await renderPlayer();

    await fireEvent(screen.getByTestId('webview'), 'httpError', { nativeEvent: { statusCode: 403 } });

    expect(onFailure).toHaveBeenCalledTimes(1);
  });

  it('does not report a failure while loading normally', async () => {
    const { onFailure } = await renderPlayer();

    expect(onFailure).not.toHaveBeenCalled();
  });
});

it('colors come only from the theme (no hexadecimal in the file)', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../src/features/training/components/video-player.tsx'), 'utf8');

  expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}/);
});
