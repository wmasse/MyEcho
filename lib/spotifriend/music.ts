/*
 * Links into each streaming service, and the artwork / previews that
 * Spotifriend links leave out to stay short. Both lookups are public,
 * keyless and CORS-enabled, so they run in the browser and the share
 * payload never touches our server.
 */
import type { MusicItem } from "./share-codec";

export type Service = "spotify" | "appleMusic";

const APPLE_PATH: Record<MusicItem["kind"], string> = {
  track: "song",
  album: "album",
  artist: "artist",
  playlist: "playlist",
};

function searchTerm(item: MusicItem) {
  return [item.name, item.artists[0]].filter(Boolean).join(" ");
}

export function spotifyURL(item: MusicItem): string {
  if (item.spotifyId) return `https://open.spotify.com/${item.kind}/${item.spotifyId}`;
  return `https://open.spotify.com/search/${encodeURIComponent(searchTerm(item))}`;
}

export function appleMusicURL(item: MusicItem): string {
  if (item.appleId) return `https://music.apple.com/${APPLE_PATH[item.kind]}/${item.appleId}`;
  return `https://music.apple.com/search?term=${encodeURIComponent(searchTerm(item))}`;
}

export function serviceURL(item: MusicItem, service: Service) {
  return service === "spotify" ? spotifyURL(item) : appleMusicURL(item);
}

type ITunesResult = {
  artworkUrl100?: string;
  previewUrl?: string;
  trackName?: string;
  collectionName?: string;
  artistName?: string;
  trackId?: number;
  collectionId?: number;
};

const cache = new Map<string, Promise<Partial<MusicItem>>>();

async function itunes(url: string): Promise<ITunesResult[]> {
  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const json = (await res.json()) as { results?: ITunesResult[] };
    return json.results ?? [];
  } catch {
    return [];
  }
}

function bigArt(url?: string) {
  return url?.replace("100x100bb", "600x600bb");
}

function norm(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\(.*?\)|\[.*?\]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

async function lookup(item: MusicItem): Promise<Partial<MusicItem>> {
  // 1. Apple ID → exact artwork + preview.
  if (item.appleId && item.kind !== "playlist") {
    const [r] = await itunes(`https://itunes.apple.com/lookup?id=${encodeURIComponent(item.appleId)}`);
    if (r) return { artwork: bigArt(r.artworkUrl100), preview: r.previewUrl };
  }
  // 2. Spotify ID → oEmbed thumbnail.
  let artwork: string | undefined;
  if (item.spotifyId) {
    try {
      const page = `https://open.spotify.com/${item.kind}/${item.spotifyId}`;
      const res = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(page)}`);
      if (res.ok) artwork = ((await res.json()) as { thumbnail_url?: string }).thumbnail_url;
    } catch {
      // fall through
    }
  }
  // 3. Name search for a preview (and artwork if we still have none).
  if ((item.kind === "track" || item.kind === "album") && item.artists.length) {
    const entity = item.kind === "album" ? "album" : "song";
    const results = await itunes(
      `https://itunes.apple.com/search?entity=${entity}&limit=5&term=${encodeURIComponent(searchTerm(item))}`
    );
    const want = norm(item.name);
    const artist = norm(item.artists[0]);
    const hit = results.find(
      (r) =>
        norm((item.kind === "album" ? r.collectionName : r.trackName) ?? "") === want &&
        norm(r.artistName ?? "").startsWith(artist)
    );
    if (hit) {
      return {
        artwork: artwork ?? bigArt(hit.artworkUrl100),
        preview: hit.previewUrl,
        appleId: item.appleId ?? String((item.kind === "album" ? hit.collectionId : hit.trackId) ?? "") ?? undefined,
      };
    }
  }
  return { artwork };
}

/** Fills in artwork / preview / Apple ID. Never throws. */
export async function enrich(item: MusicItem): Promise<MusicItem> {
  if (item.artwork && item.preview) return item;
  const key = item.spotifyId ?? item.appleId ?? `${item.kind}:${item.name}:${item.artists[0] ?? ""}`;
  let pending = cache.get(key);
  if (!pending) {
    pending = lookup(item);
    cache.set(key, pending);
  }
  const found = await pending;
  return {
    ...item,
    artwork: item.artwork ?? found.artwork,
    preview: item.preview ?? found.preview,
    appleId: item.appleId ?? (found.appleId || undefined),
  };
}
