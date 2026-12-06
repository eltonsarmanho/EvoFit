/** Video address classification and the player's request allow-list (VID-01, VID-08, VID-09, VID-10). */

export type VideoSource = { kind: 'youtube'; id: string } | { kind: 'external'; url: string };

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);
const PATH_FORMS = new Set(['shorts', 'embed', 'live', 'v']);
const PLAYER_HOST = 'www.youtube.com';

/** Origin the player page claims (the YouTube player refuses a page with no origin, error 153). */
export const PLAYER_BASE_URL = `https://${PLAYER_HOST}`;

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
 * YouTube video (only its validated id survives); `external` otherwise.
 */
export function classifyVideoUrl(value: string): VideoSource | null {
  const url = parse(value);
  if (!url || url.protocol !== 'https:') return null;

  if ((YOUTUBE_HOSTS.has(url.hostname) || url.hostname === 'youtu.be') && isPlainHost(url)) {
    const id = youtubeId(url);
    if (id !== null && YOUTUBE_ID.test(id)) return { kind: 'youtube', id };
  }
  return { kind: 'external', url: url.href };
}

/**
 * Requests the player's WebView may make: `about:blank`; as the top frame only its own page
 * (exactly the base address, with no query or fragment); as a frame only the embed of its own video. Anything else is refused.
 */
export function isAllowedPlayerRequest(request: { url?: unknown; isTopFrame?: boolean }, id: string): boolean {
  if (!YOUTUBE_ID.test(id)) return false;
  if (request.url === 'about:blank') return true;
  const url = parse(request.url);
  if (!url || url.protocol !== 'https:' || url.hostname !== PLAYER_HOST || !isPlainHost(url)) return false;
  // the page is exactly the base address (no query, no fragment); the embed carries the player's own parameters
  return request.isTopFrame === false ? url.pathname === `/embed/${id}` : url.href === `${PLAYER_BASE_URL}/`;
}
