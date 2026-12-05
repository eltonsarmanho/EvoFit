import * as WebBrowser from 'expo-web-browser';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { useTheme } from '@/theme/use-theme';

const HTTPS_URL = /^https:\/\/[^\s/?#]+/i;

async function openVideo(url: string) {
  try {
    await WebBrowser.openBrowserAsync(url);
  } catch {
    // no browser available: the screen stays as it is
  }
}

/** One "Ver vídeo" button per `https` address; any other address is ignored (TRAIN-64, TRAIN-65). */
export function VideoLinks({ urls }: { urls: string[] | null }) {
  const { spacing } = useTheme();
  const valid = (urls ?? []).map((url) => url.trim()).filter((url) => HTTPS_URL.test(url));
  if (valid.length === 0) return null;

  return (
    <View style={{ gap: spacing.sm }}>
      {valid.map((url, index) => (
        <Button key={`${index}:${url}`} label="Ver vídeo" onPress={() => void openVideo(url)} />
      ))}
    </View>
  );
}
