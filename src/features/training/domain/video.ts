/** Video address classification and the player's navigation allow-list (VID-01, VID-08, VID-09, VID-10). */

export type VideoSource = { kind: 'youtube'; id: string; embedUrl: string } | { kind: 'external'; url: string };

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const PATH_FORMS = new Set(['shorts', 'embed', 'live', 'v']);
const EMBED_HOST = 'www.youtube-nocookie.com';

function parse(value: unknown): URL | null {
  if (typeof value !== 'string') return null;
  try {
    return new URL(value.trim());
  } catch {
    return null;
  }
}

/** A plain address of the host: no userinfo and no explicit non-default port. */
function isPlainHost(url: URL): boolean {
  return url.username === '' && url.password === '' && url.port === '';
}

function youtubeId(url: URL): string | null {
  const segments = url.pathname.split('/').slice(1);
  if (segments.at(-1) === '') segments.pop(); // one trailing slash is fine
  if (url.hostname === 'youtu.be') return segments.length === 1 ? segments[0] : null;
  if (segments.length === 1 && segments[0] === 'watch') return url.searchParams.get('v');
  if (segments.length === 2 && PATH_FORMS.has(segments[0])) return segments[1];
  return null;
}

/**
 * `null` when the address is not `https` (or not an address at all); `youtube` for a recognized
 * YouTube video, with an embed address the app builds from the id alone; `external` otherwise.
 */
export function classifyVideoUrl(value: string): VideoSource | null {
  const url = parse(value);
  if (!url || url.protocol !== 'https:') return null;

  if ((YOUTUBE_HOSTS.has(url.hostname) || url.hostname === 'youtu.be') && isPlainHost(url)) {
    const id = youtubeId(url);
    if (id !== null && YOUTUBE_ID.test(id)) return { kind: 'youtube', id, embedUrl: `https://${EMBED_HOST}/embed/${id}` };
  }
  return { kind: 'external', url: url.href };
}

/** The player may only stay on the embed of its own video (or `about:blank`). */
export function isAllowedEmbedNavigation(value: string, id: string): boolean {
  if (!YOUTUBE_ID.test(id)) return false;
  if (value === 'about:blank') return true;
  const url = parse(value);
  return !!url && url.protocol === 'https:' && url.hostname === EMBED_HOST && isPlainHost(url) && url.pathname === `/embed/${id}`;
}
