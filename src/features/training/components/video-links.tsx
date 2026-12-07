import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { View } from 'react-native';

import { StatusMessage } from '@/components/ui/status-message';
import { Button } from '@/components/ui/button';
import { VideoPlayer } from '@/features/training/components/video-player';
import { isOnline } from '@/features/training/connectivity';
import { classifyVideoUrl, failureMessage, type PlayerFailure } from '@/features/training/domain/video';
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
 * One button per video address (VID-01, VID-08, VID-09): YouTube plays in the card (VID-02 to VID-07),
 * any other `https` address opens in the system browser.
 */
export function VideoLinks({ urls, active = true }: VideoLinksProps) {
  const { spacing } = useTheme();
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
      {entries.map(({ index, url, source }) =>
        source.kind === 'youtube' ? (
          <Button
            key={`${index}:${url}`}
            label={opened?.index === index && !failed ? 'Fechar vídeo' : 'Ver vídeo'}
            onPress={() => toggle(index)}
            hint={entries.length > 1 ? `Vídeo ${index + 1}` : undefined}
          />
        ) : (
          <Button
            key={`${index}:${url}`}
            label="Abrir vídeo"
            onPress={() => void openInBrowser(source.url)}
            hint={entries.length > 1 ? `Vídeo ${index + 1}` : undefined}
          />
        ),
      )}
    </View>
  );
}
