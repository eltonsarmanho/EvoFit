import { StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';

import { isAllowedEmbedNavigation } from '@/features/training/domain/video';
import { useTheme } from '@/theme/use-theme';

type VideoPlayerProps = {
  /** YouTube id already validated by `classifyVideoUrl`. */
  id: string;
  /** Called when the embed cannot be loaded (network or HTTP error, VID-07). */
  onFailure: () => void;
};

/** In-card YouTube player (VID-02): a WebView locked to the embed of its own video (VID-10). */
export function VideoPlayer({ id, onFailure }: VideoPlayerProps) {
  const { colors, radius } = useTheme();

  return (
    <View testID="video-player" style={[styles.box, { backgroundColor: colors.surfaceMuted, borderRadius: radius.md }]}>
      <WebView
        accessibilityLabel="Vídeo do exercício"
        style={styles.fill}
        source={{ uri: `https://www.youtube-nocookie.com/embed/${id}` }}
        originWhitelist={['https://*']}
        onShouldStartLoadWithRequest={(request) => isAllowedEmbedNavigation(request.url, id)}
        onError={onFailure}
        onHttpError={onFailure}
        javaScriptEnabled
        domStorageEnabled
        allowsFullscreenVideo
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction
        setSupportMultipleWindows={false}
        javaScriptCanOpenWindowsAutomatically={false}
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        mixedContentMode="never"
        allowsLinkPreview={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: '100%', aspectRatio: 16 / 9, overflow: 'hidden' },
  fill: { flex: 1 },
});
