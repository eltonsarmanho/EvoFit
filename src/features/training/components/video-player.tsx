import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useYouTubeEvent, useYouTubePlayer, YoutubeView, type YoutubePlayerVars } from 'react-native-youtube-bridge';

import {
  failureLog,
  isAllowedPlayerRequest,
  playerErrorFailure,
  PLAYER_TIMEOUT_FAILURE,
  type PlayerFailure,
} from '@/features/training/domain/video';
import { useTheme } from '@/theme/use-theme';

/** How long the player may take to become ready before the load counts as failed (VID-07). */
export const PLAYER_READY_TIMEOUT_MS = 20_000;

/**
 * The student taps play inside the player (VID-02): no autoplay and no forced mute. The owner's device test
 * used `autoplay: true, muted: true`; if playing without autoplay misbehaves on a device, change it here.
 * `playsinline: true` plays inside the card on iOS (with `false` it opened full screen); the student can still
 * enlarge it with YouTube's own full-screen button.
 */
const PLAYER_VARS: YoutubePlayerVars = { autoplay: false, controls: true, playsinline: true, rel: false, muted: false };

type VideoPlayerProps = {
  /** YouTube id already validated by `classifyVideoUrl`; the only thing the player receives. */
  id: string;
  /** Called when the player cannot be loaded (player error or no answer, VID-07). */
  onFailure: (failure: PlayerFailure) => void;
};

/** Development diagnostic (one line, no address, id or payload), then the failure goes to the card. */
function report(failure: PlayerFailure, notify: (failure: PlayerFailure) => void) {
  if (__DEV__) console.warn(failureLog(failure));
  notify(failure);
}

/**
 * In-card YouTube player (VID-02): `react-native-youtube-bridge` on its own inline page (no third-party
 * host) with a WebView locked to that page and the embed of its own video (VID-10). Unmounting destroys the
 * player (VID-04).
 */
export function VideoPlayer({ id, onFailure }: VideoPlayerProps) {
  const { colors, radius } = useTheme();
  const player = useYouTubePlayer(id, PLAYER_VARS);
  const [ready, setReady] = useState(false);
  const failure = useRef(onFailure);
  useEffect(() => {
    failure.current = onFailure;
  }, [onFailure]);

  useYouTubeEvent(player, 'ready', () => setReady(true));
  useYouTubeEvent(player, 'error', (error) => report(playerErrorFailure(error?.code), failure.current));

  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => report(PLAYER_TIMEOUT_FAILURE, failure.current), PLAYER_READY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [ready]);

  return (
    <View testID="video-player" style={[styles.box, { backgroundColor: colors.surfaceMuted, borderRadius: radius.md }]}>
      <YoutubeView
        player={player}
        useInlineHtml
        width="100%"
        height="100%"
        webViewProps={{
          accessibilityLabel: 'Vídeo do exercício',
          // '*' so the WebView hands every request to the filter below; any narrower list would send what it
          // excludes (http:, intent:, vnd.youtube:) to Linking.openURL before the filter runs (VID-10)
          originWhitelist: ['*'],
          onShouldStartLoadWithRequest: (request: { url: string }) => isAllowedPlayerRequest(request, id),
          setSupportMultipleWindows: false,
          javaScriptCanOpenWindowsAutomatically: false,
          allowFileAccess: false,
          allowFileAccessFromFileURLs: false,
          allowUniversalAccessFromFileURLs: false,
          mixedContentMode: 'never',
          // YouTube cookies are refused (VID-12). Android: third party cookies are refused (the embed is third party
          // to the player page), DOM storage and cache are off, old cookies are erased. A cookie of the local player
          // page itself would not be refused (accepted residual). iOS: the store lives in memory only and is gone
          // with the player; there is no prop to refuse cookies there.
          // The app itself authenticates with tokens, never cookies.
          incognito: true,
          thirdPartyCookiesEnabled: false,
          sharedCookiesEnabled: false,
          domStorageEnabled: false,
          cacheEnabled: false,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: 16 / 9, overflow: 'hidden' },
});
