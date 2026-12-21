import { ExternalLink, Play, X } from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { StatusMessage } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { VideoPlayer } from '@/features/training/components/video-player';
import { isOnline } from '@/features/training/connectivity';
import { classifyVideoUrl, failureMessage, type PlayerFailure } from '@/features/training/domain/video';
import { fonts, largeText, minTouch } from '@/theme/tokens';
import { useFontScale } from '@/theme/use-font-scale';
import { useTheme } from '@/theme/use-theme';

async function openInBrowser(url: string) {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    // no browser available: the screen stays as it is
  }
}

type VideoLinksProps = {
  urls: string[] | null;
  /** False when the card is not the page in view: the open video is closed (VID-04). */
  active?: boolean;
  /** What the buttons sit beside: the name of the exercise. */
  children?: ReactNode;
};

/**
 * The videos of a card as small buttons beside its title (UXS-04, VID-01, VID-08, VID-09). YouTube plays in the card,
 * above the title (VID-02 to VID-07), any other `https` address opens in the system browser (SETROW-22).
 */
export function VideoLinks({ urls, active = true, children }: VideoLinksProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [failure, setFailure] = useState<PlayerFailure | null>(null);
  const failed = failure !== null;
  const [offline, setOffline] = useState(false);
  // With a large font the buttons go under the title, which would be squeezed otherwise.
  const large = useFontScale() >= largeText;

  // Adjust state while rendering when `active` flips off (VID-04): no effect, no extra paint.
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    if (!active) {
      setOpenIndex(null);
      setFailure(null);
      setOffline(false);
    }
  }

  const entries = (urls ?? []).flatMap((url, index) => {
    const source = classifyVideoUrl(url);
    return source ? [{ index, url: url.trim(), source }] : [];
  });
  if (entries.length === 0) return children ? <>{children}</> : null;

  const opened = active && openIndex !== null ? entries.find((entry) => entry.index === openIndex) : undefined;

  const toggle = (index: number) => {
    if (openIndex === index && !failed) {
      setOpenIndex(null);
    } else if (isOnline()) {
      setFailure(null);
      setOffline(false);
      setOpenIndex(index);
    } else {
      setOffline(true);
    }
  };

  return (
    <View style={{ gap: spacing.sm }}>
      {opened && opened.source.kind === 'youtube' && !failed ? (
        <VideoPlayer key={opened.index} id={opened.source.id} onFailure={setFailure} />
      ) : null}
      {opened && failure ? (
        <View style={{ gap: spacing.sm }}>
          <StatusMessage message={failureMessage(failure)} tone="danger" variant="caption" />
          <Button label="Abrir vídeo" onPress={() => void openInBrowser(opened.url)} />
        </View>
      ) : null}
      <StatusMessage message={offline ? 'Vídeo precisa de internet.' : null} tone="warning" variant="caption" />
      <View style={[!large && styles.row, { gap: spacing.md }]}>
        <View style={!large && styles.fill}>{children}</View>
        <View style={{ gap: spacing.sm, flexDirection: large ? 'row' : 'column', flexWrap: 'wrap' }}>
          {entries.map(({ index, url, source }) => {
            const youtube = source.kind === 'youtube';
            const isOpen = youtube && opened?.index === index && !failed;
            const Icon = isOpen ? X : youtube ? Play : ExternalLink;
            return (
              <Pressable
                key={`${index}:${url}`}
                accessibilityRole="button"
                accessibilityLabel={isOpen ? 'Fechar vídeo' : youtube ? 'Ver vídeo' : 'Abrir vídeo'}
                accessibilityHint={entries.length > 1 ? `Vídeo ${index + 1}` : undefined}
                onPress={() => (youtube ? toggle(index) : void openInBrowser(source.url))}
                style={[styles.button, { borderColor: colors.borderStrong, borderRadius: radius.md, paddingHorizontal: spacing.sm }]}>
                <Icon size={20} color={colors.link} />
                <Text style={[typography.caption, styles.label, { color: colors.link }]}>{isOpen ? 'Fechar' : 'Vídeo'}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  fill: { flex: 1 },
  button: { minWidth: minTouch, minHeight: minTouch, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  label: { fontFamily: fonts.textSemibold },
});
