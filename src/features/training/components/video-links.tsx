import { Play } from 'lucide-react-native';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { StatusMessage } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { VideoPlayer } from '@/features/training/components/video-player';
import { isOnline } from '@/features/training/connectivity';
import { classifyVideoUrl, failureMessage, type PlayerFailure } from '@/features/training/domain/video';
import { fonts, minTouch } from '@/theme/tokens';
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
};

/**
 * The first element of the card (SETROW-20): one 16:9 area per video address (VID-01, VID-08, VID-09). YouTube
 * plays in the area (VID-02 to VID-07, SETROW-21), any other `https` address opens in the system browser (SETROW-22).
 */
export function VideoLinks({ urls, active = true }: VideoLinksProps) {
  const { colors, spacing, radius, typography } = useTheme();
  const [openIndex, setOpenIndex] = useState<number | null>(null);
  const [failure, setFailure] = useState<PlayerFailure | null>(null);
  const failed = failure !== null;
  const [offline, setOffline] = useState(false);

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
  if (entries.length === 0) return null;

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
      {entries.map(({ index, url, source }) => {
        const youtube = source.kind === 'youtube';
        const isOpen = youtube && opened?.index === index && !failed;
        const label = youtube ? 'Ver vídeo' : 'Abrir vídeo';
        // The playing area is the player itself, shown above. What is left is the way to close it.
        if (isOpen) return <Button key={`${index}:${url}`} label="Fechar vídeo" onPress={() => toggle(index)} hint={entries.length > 1 ? `Vídeo ${index + 1}` : undefined} />;
        return (
          <Pressable
            key={`${index}:${url}`}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityHint={entries.length > 1 ? `Vídeo ${index + 1}` : undefined}
            onPress={() => (youtube ? toggle(index) : void openInBrowser(source.url))}
            style={[styles.area, { backgroundColor: colors.surfaceMuted, borderColor: colors.border, borderRadius: radius.md, gap: spacing.sm, minHeight: minTouch }]}>
            <Play size={32} color={colors.link} />
            <Text style={[typography.body, styles.label, { color: colors.text }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  area: { width: '100%', aspectRatio: 16 / 9, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  label: { fontFamily: fonts.textSemibold },
});
