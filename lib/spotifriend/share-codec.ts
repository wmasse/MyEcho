/*
 * Spotifriend share links, decoded in the browser.
 *
 * Mirrors SFSocial/LinkCodec.swift in the Spotifriend app. The payload
 * lives in the URL fragment (never sent to the server):
 *
 *   /s/p#<payload>  a song someone sent     /s/i#<payload>  an invite
 *   /s/m#<payload>  a mix
 *
 * payload = format char + base64url(body), no padding
 *   "A"  body is UTF-8 JSON
 *   "B"  body is raw DEFLATE (RFC 1951) of that JSON
 *
 * Unknown format chars are rejected so new formats can be added safely.
 */

export type ShareKind = "p" | "i" | "m";

export type ItemKind = "track" | "album" | "artist" | "playlist";

export type MusicItem = {
  kind: ItemKind;
  name: string;
  artists: string[];
  album?: string;
  durationSeconds?: number;
  year?: string;
  isrc?: string;
  spotifyId?: string;
  appleId?: string;
  color?: string;
  artwork?: string;
  preview?: string;
};

export type SharedPick = {
  item: MusicItem;
  fromName: string;
  fromHandle?: string;
  fromEmoji?: string;
  note?: string;
  sentAt: Date;
};

export type FriendInvite = {
  name: string;
  handle?: string;
  emoji?: string;
  colorIndex?: number;
  service?: "spotify" | "appleMusic";
  favorites: MusicItem[];
};

export type SharedMix = {
  title: string;
  fromName: string;
  fromHandle?: string;
  note?: string;
  items: MusicItem[];
};

export type Share =
  | { kind: "p"; pick: SharedPick }
  | { kind: "i"; invite: FriendInvite }
  | { kind: "m"; mix: SharedMix };

// Same limits as the app.
const MAX_PAYLOAD = 24_000;
const MAX_JSON_BYTES = 256 * 1024;

type WireItem = {
  k?: string;
  n: string;
  a?: string[];
  al?: string;
  d?: number;
  y?: string;
  i?: string;
  s?: string;
  m?: string;
  c?: string;
  art?: string;
  pv?: string;
};

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

function safeURL(v: unknown): string | undefined {
  const s = str(v);
  if (!s) return undefined;
  try {
    const url = new URL(s);
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function item(w: WireItem | undefined): MusicItem | null {
  if (!w || typeof w !== "object" || !str(w.n)) return null;
  const kind: ItemKind =
    w.k === "a" ? "album" : w.k === "r" ? "artist" : w.k === "p" ? "playlist" : "track";
  const color = str(w.c);
  return {
    kind,
    name: w.n,
    artists: Array.isArray(w.a) ? w.a.filter((x) => typeof x === "string") : [],
    album: str(w.al),
    durationSeconds: typeof w.d === "number" ? w.d : undefined,
    year: str(w.y),
    isrc: str(w.i),
    spotifyId: str(w.s) && /^[A-Za-z0-9]+$/.test(w.s!) ? w.s : undefined,
    appleId: str(w.m) && /^[A-Za-z0-9.\-]+$/.test(w.m!) ? w.m : undefined,
    color: color && /^[0-9a-fA-F]{6}$/.test(color) ? `#${color}` : undefined,
    artwork: safeURL(w.art),
    preview: safeURL(w.pv),
  };
}

function base64urlToBytes(s: string): Uint8Array | null {
  if (!/^[A-Za-z0-9\-_+/]*={0,2}$/.test(s)) return null;
  let b64 = s.replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
  if (b64.length % 4 === 1) return null;
  b64 += "=".repeat((4 - (b64.length % 4)) % 4);
  try {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === "undefined") return null;
  try {
    const stream = new Blob([bytes as BlobPart])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"));
    const reader = stream.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.length;
      if (total > MAX_JSON_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      out.set(c, offset);
      offset += c.length;
    }
    return out;
  } catch {
    return null;
  }
}

async function unpack(payload: string): Promise<unknown> {
  let p = payload.trim();
  if (p.startsWith("#")) p = p.slice(1);
  try {
    p = decodeURIComponent(p);
  } catch {
    // leave as is
  }
  if (!p || p.length > MAX_PAYLOAD) return null;
  const body = base64urlToBytes(p.slice(1));
  if (!body) return null;
  let json: Uint8Array | null;
  if (p[0] === "A") json = body;
  else if (p[0] === "B") json = await inflateRaw(body);
  else return null;
  if (!json || json.length > MAX_JSON_BYTES) return null;
  try {
    return JSON.parse(new TextDecoder().decode(json));
  } catch {
    return null;
  }
}

/** Decodes a fragment (with or without the leading #) for the given page. */
export async function decodeShare(kind: ShareKind, fragment: string): Promise<Share | null> {
  const raw = (await unpack(fragment)) as Record<string, unknown> | null;
  if (!raw || typeof raw !== "object") return null;

  if (kind === "p") {
    const it = item(raw.i as WireItem);
    const from = str(raw.f);
    if (!it || !from) return null;
    return {
      kind,
      pick: {
        item: it,
        fromName: from,
        fromHandle: str(raw.h),
        fromEmoji: str(raw.e),
        note: str(raw.o),
        sentAt: new Date((typeof raw.t === "number" ? raw.t : 0) * 1000),
      },
    };
  }

  if (kind === "i") {
    const name = str(raw.n);
    if (!name) return null;
    const favorites = Array.isArray(raw.f)
      ? (raw.f as WireItem[]).map(item).filter((x): x is MusicItem => x !== null)
      : [];
    return {
      kind,
      invite: {
        name,
        handle: str(raw.h),
        emoji: str(raw.e),
        colorIndex: typeof raw.c === "number" ? raw.c : undefined,
        service: raw.s === "s" ? "spotify" : raw.s === "a" ? "appleMusic" : undefined,
        favorites: favorites.slice(0, 5),
      },
    };
  }

  const title = str(raw.t);
  const from = str(raw.f);
  if (!title || !from || !Array.isArray(raw.i)) return null;
  return {
    kind,
    mix: {
      title,
      fromName: from,
      fromHandle: str(raw.h),
      note: str(raw.o),
      items: (raw.i as WireItem[])
        .map(item)
        .filter((x): x is MusicItem => x !== null)
        .slice(0, 50),
    },
  };
}
