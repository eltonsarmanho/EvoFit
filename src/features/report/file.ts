import { Directory, File, Paths } from 'expo-file-system';
import { startActivityAsync } from 'expo-intent-launcher';
import { shareAsync } from 'expo-sharing';

import type { Report } from '@/services/endpoints/report';

/** Android: `FLAG_GRANT_READ_URI_PERMISSION`, so the viewer reads this file and nothing else. */
const GRANT_READ = 1;
const PDF = 'application/pdf';

// The report has training and heart rate data: it lives only in this folder of the cache, and only while the screen is open.
const folder = () => new Directory(Paths.cache, 'report');

export function removeReports(): void {
  try {
    const dir = folder();
    if (dir.exists) dir.delete();
  } catch {
    // The system empties the cache by itself, and the next report tries again.
  }
}

export async function writeReport({ bytes, name }: Report): Promise<File> {
  removeReports();
  const dir = folder();
  dir.create({ intermediates: true, idempotent: true });
  const file = new File(dir, name);
  file.create({ overwrite: true });
  await file.write(bytes);
  return file;
}

export async function openReport(file: File): Promise<void> {
  await startActivityAsync('android.intent.action.VIEW', { data: file.contentUri, type: PDF, flags: GRANT_READ });
}

export async function shareReport(file: File): Promise<void> {
  await shareAsync(file.uri, { mimeType: PDF, UTI: 'com.adobe.pdf' });
}
