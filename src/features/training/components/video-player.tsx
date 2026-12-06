import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import YoutubePlayer from 'react-native-youtube-iframe';

import {
  failureLog,
  httpFailure,
  isAllowedPlayerRequest,
  PLAYER_BASE_URL,
  playerErrorFailure,
  PLAYER_TIMEOUT_FAILURE,
  WEBVIEW_FAILURE,
  type PlayerFailure,
} from '@/features/training/domain/video';
import { useTheme } from '@/theme/use-theme';

/** How long the player may take to become ready before the load counts as failed (VID-07). */
export const PLAYER_READY_TIMEOUT_MS = 20_000;

type VideoPlayerProps = {
  /** YouTube id already validated by `classifyVideoUrl`; the only thing the player receives. */
  id: string;
  /** Called when the player cannot be loaded (player, network or HTTP error, or no answer, VID-07). */
  onFailure: (failure: PlayerFailure) => void;
};

/** Development diagnostic (one line, no address, id or payload), then the failure goes to the card. */
function report(failure: PlayerFailure, notify: (failure: PlayerFailure) => void) {
  if (__DEV__) console.warn(failureLog(failure));
  notify(failure);
}

/**
 * In-card YouTube player (VID-02): `react-native-youtube-iframe` with its own local page (no
 * third-party host) and a WebView locked to that page and the embed of its own video (VID-10). The page's origin is the app's
 * identifier, not a YouTube address.
 */
export function VideoPlayer({ id, onFailure }: VideoPlayerProps) {
  const { colors, radius } = useTheme();
  const [ready, setReady] = useState(false);
  const failure = useRef(onFailure);
  useEffect(() => {
    failure.current = onFailure;
  }, [onFailure]);

  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(() => report(PLAYER_TIMEOUT_FAILURE, failure.current), PLAYER_READY_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [ready]);

  return (
    <View testID="video-player" style={[styles.box, { backgroundColor: colors.surfaceMuted, borderRadius: radius.md }]}>
      <YoutubePlayer
        videoId={id}
        play={false}
        useLocalHTML
        baseUrlOverride={PLAYER_BASE_URL}
        initialPlayerParams={{ rel: false, modestbranding: true }}
        viewContainerStyle={styles.fill}
        onReady={() => setReady(true)}
        onError={(name: unknown) => report(playerErrorFailure(name), failure.current)}
        webViewProps={{
          accessibilityLabel: 'Vídeo do exercício',
          // '*' so the WebView hands every request to the filter below; any narrower list would send what it
          // excludes (http:, intent:, vnd.youtube:) to Linking.openURL before the filter runs (VID-10)
          originWhitelist: ['*'],
          onShouldStartLoadWithRequest: (request: { url: string }) => isAllowedPlayerRequest(request, id),
          onError: () => report(WEBVIEW_FAILURE, failure.current),
          onHttpError: (event: { nativeEvent?: { statusCode?: unknown } }) => report(httpFailure(event?.nativeEvent?.statusCode), failure.current),
          javaScriptEnabled: true,
          domStorageEnabled: true,
          mediaPlaybackRequiresUserAction: true,
          setSupportMultipleWindows: false,
          javaScriptCanOpenWindowsAutomatically: false,
          allowFileAccess: false,
          allowFileAccessFromFileURLs: false,
          allowUniversalAccessFromFileURLs: false,
          mixedContentMode: 'never',
          allowsLinkPreview: false,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: 16 / 9, overflow: 'hidden' },
  fill: { flex: 1 },
});
