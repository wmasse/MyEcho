"use client";

/*
 * The page someone sees when they open a Spotifriend link without the app.
 * Design follows the app's "Liner Notes" language: the music and the people
 * are the page, the accent colour only marks things you can tap, and a
 * friend's own words are set in serif.
 */
import { useEffect, useRef, useState } from "react";
import {
  decodeShare,
  type FriendInvite,
  type MusicItem,
  type Share,
  type ShareKind,
  type SharedMix,
  type SharedPick,
} from "@/lib/spotifriend/share-codec";
import { enrich, serviceURL, type Service } from "@/lib/spotifriend/music";
import { GET_APP_URL } from "@/lib/spotifriend/config";

// Theme.friendColors in the app.
const FRIEND_COLORS = [
  "#E8607A", "#EE8A4A", "#D9A928", "#6DAE5A", "#3FB39A", "#2FA7B8",
  "#4C9BE0", "#5B7BE3", "#7A68D8", "#A05CC9", "#D45B9E", "#A67C58",
];
const ACCENT = "#FF7A45";

function friendColor(i?: number) {
  const n = FRIEND_COLORS.length;
  return FRIEND_COLORS[(((i ?? 7) % n) + n) % n];
}

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0])
      .join("")
      .toUpperCase() || "?"
  );
}

function firstName(name: string) {
  return name.split(/\s+/)[0] || name;
}

function subtitle(item: MusicItem) {
  if (item.kind === "artist") return "Artist";
  const parts = [item.artists.join(", "), item.kind === "album" ? item.year : item.album];
  return parts.filter(Boolean).join(" · ");
}

type State = { status: "loading" } | { status: "invalid" } | { status: "ready"; share: Share };

export default function ShareLanding({ kind }: { kind: ShareKind }) {
  const [state, setState] = useState<State>({ status: "loading" });
  const [hash, setHash] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const fragment = window.location.hash || new URLSearchParams(window.location.search).get("d") || "";
      setHash(fragment.replace(/^#/, ""));
      const share = fragment ? await decodeShare(kind, fragment) : null;
      if (cancelled) return;
      setState(share ? { status: "ready", share } : { status: "invalid" });
    }
    void load();
    window.addEventListener("hashchange", load);
    return () => {
      cancelled = true;
      window.removeEventListener("hashchange", load);
    };
  }, [kind]);

  const appLink = hash ? `spotifriend://${kind}#${hash}` : "spotifriend://home";

  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#0C0C0E] text-[#F4F2EE]">
      {state.status === "loading" && <Loading />}
      {state.status === "invalid" && <Invalid />}
      {state.status === "ready" && state.share.kind === "p" && <PickView pick={state.share.pick} appLink={appLink} />}
      {state.status === "ready" && state.share.kind === "i" && <InviteView invite={state.share.invite} appLink={appLink} />}
      {state.status === "ready" && state.share.kind === "m" && <MixView mix={state.share.mix} appLink={appLink} />}
    </main>
  );
}

// MARK: Shared pieces

function Wash({ color }: { color?: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 h-[70vh] transition-[background] duration-700"
      style={{
        background: `radial-gradient(ellipse 120% 70% at 50% 0%, ${color ?? ACCENT}66, ${color ?? ACCENT}1f 55%, transparent 100%)`,
      }}
    />
  );
}

function Page({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <>
      <Wash color={color} />
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[34rem] flex-col px-5 pb-12 pt-8 sm:pt-14">
        {children}
        <Footer />
      </div>
    </>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[#F4F2EE]/65">{children}</p>
  );
}

function Art({ item, size, glow = false }: { item: MusicItem; size: number; glow?: boolean }) {
  const radius = size >= 120 ? 18 : 10;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      {glow && (
        <div
          aria-hidden
          className="absolute inset-[6%] translate-y-[8%] blur-2xl opacity-60"
          style={{ background: item.color ?? ACCENT, borderRadius: radius }}
        />
      )}
      <div
        className="relative h-full w-full overflow-hidden ring-1 ring-white/10"
        style={{ borderRadius: radius, background: `${item.color ?? "#2a2a2e"}88` }}
      >
        {item.artwork && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.artwork} alt="" width={size} height={size} className="h-full w-full object-cover" />
        )}
      </div>
    </div>
  );
}

function Quote({ text, by }: { text: string; by?: string }) {
  return (
    <figure className="mt-8">
      <blockquote className="font-serif text-[1.35rem] italic leading-snug text-[#F4F2EE]">“{text}”</blockquote>
      {by && <figcaption className="mt-2 text-sm text-[#F4F2EE]/60">— {by}</figcaption>}
    </figure>
  );
}

/** Tinted words with a soft fill: the app's `.inline(prominent:)` style. */
function Action({
  href,
  children,
  prominent = false,
}: {
  href: string;
  children: React.ReactNode;
  prominent?: boolean;
}) {
  const external = href.startsWith("http");
  return (
    <a
      href={href}
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 font-semibold transition active:scale-[0.97] ${
        prominent ? "bg-[#FF7A45]/15 text-[1.05rem] hover:bg-[#FF7A45]/25" : "text-[0.95rem] hover:bg-[#FF7A45]/10"
      }`}
      style={{ color: ACCENT }}
    >
      {children}
    </a>
  );
}

function GetTheApp({ appLink, title, body, openLabel }: { appLink: string; title: string; body: string; openLabel: string }) {
  return (
    <section className="mt-14 border-t border-white/10 pt-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-[0.95rem] leading-relaxed text-[#F4F2EE]/65">{body}</p>
      <div className="-ml-4 mt-4 flex flex-wrap gap-1">
        <Action href={appLink}>{openLabel}</Action>
        <Action href={GET_APP_URL}>Get Echo</Action>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="mt-auto pt-16 text-xs text-[#F4F2EE]/40">
      Echo remembers which friend put you on to every song. This link&apos;s contents stay in your browser.
    </footer>
  );
}

function useEnriched(items: MusicItem[]) {
  const [out, setOut] = useState(items);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      // A handful at a time keeps the iTunes API happy on long mixes.
      const next = [...items];
      for (let i = 0; i < items.length; i += 6) {
        const batch = await Promise.all(items.slice(i, i + 6).map(enrich));
        batch.forEach((it, j) => (next[i + j] = it));
        if (cancelled) return;
        setOut([...next]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [items]);
  return out;
}

// MARK: Pick

function PickView({ pick, appLink }: { pick: SharedPick; appLink: string }) {
  const [item] = useEnriched(useStable([pick.item]));
  const who = firstName(pick.fromName);
  useTitle(`${who} put you on to “${item.name}”`);
  const order: Service[] =
    item.appleId && !item.spotifyId ? ["appleMusic", "spotify"] : ["spotify", "appleMusic"];
  return (
    <>
      {/* Art hero: full-bleed cover, a scrim, white type and one glass strip of actions. */}
      <section
        className="relative mx-auto flex min-h-[min(78vh,46rem)] w-full max-w-[56rem] flex-col justify-end overflow-hidden sm:mt-6 sm:rounded-[30px]"
        style={{ background: item.color ?? "#2a2a2e" }}
      >
        {item.artwork && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.artwork} alt="" className="absolute inset-0 h-full w-full object-cover" />
        )}
        <div
          aria-hidden
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(to bottom, rgb(0 0 0 / 0.35), transparent 20%, transparent 30%, rgb(0 0 0 / 0.6) 58%, rgb(0 0 0 / 0.9) 100%)",
          }}
        />
        <div className="relative mx-auto w-full max-w-[34rem] px-5 pb-7 pt-40 text-white [text-shadow:0_2px_10px_rgb(0_0_0/0.3)]">
          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-white/85">
            {pick.fromEmoji ? `${pick.fromEmoji} ` : ""}
            {pick.fromName} put you on to
          </p>
          <h1 className="mt-2 text-[2.6rem] font-extrabold leading-[1.02] tracking-[-0.03em]">{item.name}</h1>
          <p className="mt-2 text-[1.02rem] text-white/80">{subtitle(item)}</p>
          {pick.note && (
            <p className="mt-4 font-serif text-[1.4rem] italic leading-snug text-white/95">“{pick.note}”</p>
          )}
          <HeroStrip>
            {order.map((s) => (
              <HeroWord key={s} href={serviceURL(item, s)}>
                {s === "spotify" ? "Spotify" : "Apple Music"}
              </HeroWord>
            ))}
            {item.preview ? <HeroPreview url={item.preview} /> : null}
          </HeroStrip>
        </div>
      </section>
      <div className="relative mx-auto flex w-full max-w-[34rem] flex-col px-5 pb-12">
        <GetTheApp
          appLink={appLink}
          title={`Remember that ${who} put you on`}
          body={`Echo keeps every song your friends send you, credited to them, so you can see whose taste hits. Open this in the app and it's saved to ${who}.`}
          openLabel="Save in Echo"
        />
        <Footer />
      </div>
    </>
  );
}

/** The hero's actions: one translucent glass capsule, white words, faint dots between them. */
function HeroStrip({ children }: { children: React.ReactNode }) {
  const items = (Array.isArray(children) ? children.flat() : [children]).filter(Boolean);
  return (
    <div className="mt-5 inline-flex h-11 items-center rounded-full bg-white/15 px-1 ring-1 ring-white/25 backdrop-blur-xl">
      {items.map((child, i) => (
        <span key={i} className="flex items-center">
          {i > 0 && (
            <span aria-hidden className="px-0.5 font-bold text-white/45">
              ·
            </span>
          )}
          {child}
        </span>
      ))}
    </div>
  );
}

const heroWord =
  "inline-flex h-11 min-w-11 items-center justify-center rounded-full px-3 text-[0.95rem] font-semibold text-white transition active:scale-95 active:opacity-50";

function HeroWord({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={heroWord}>
      {children}
    </a>
  );
}

function HeroPreview({ url }: { url?: string }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  if (!url) return null;
  return (
    <>
      <audio ref={audio} src={url} preload="none" onEnded={() => setPlaying(false)} onPause={() => setPlaying(false)} />
      <button
        type="button"
        className={heroWord}
        onClick={() => {
          const a = audio.current;
          if (!a) return;
          if (playing) a.pause();
          else void a.play().then(() => setPlaying(true)).catch(() => setPlaying(false));
        }}
      >
        {playing ? "Pause" : "Preview"}
      </button>
    </>
  );
}

// MARK: Invite

function InviteView({ invite, appLink }: { invite: FriendInvite; appLink: string }) {
  const favorites = useEnriched(useStable(invite.favorites));
  const who = firstName(invite.name);
  const color = friendColor(invite.colorIndex);
  const service: Service = invite.service ?? "spotify";
  useTitle(`Add ${who} on Echo`);
  return (
    <Page color={color}>
      <Eyebrow>Invite</Eyebrow>
      <div className="mt-10 flex flex-col items-center text-center">
        <div
          className="flex h-28 w-28 items-center justify-center rounded-full text-5xl font-semibold text-white ring-2 ring-offset-4 ring-offset-[#0C0C0E]"
          style={{ background: color, ["--tw-ring-color" as string]: color }}
        >
          {invite.emoji ? <span>{invite.emoji}</span> : <span className="text-4xl">{initials(invite.name)}</span>}
        </div>
        <h1 className="mt-6 text-[2.1rem] font-bold tracking-tight">{invite.name}</h1>
        <p className="mt-1 text-[#F4F2EE]/65">
          {[invite.handle && `@${invite.handle}`, invite.service && `listens on ${invite.service === "spotify" ? "Spotify" : "Apple Music"}`]
            .filter(Boolean)
            .join(" · ") || "wants to swap songs with you"}
        </p>
      </div>
      <div className="mt-8 flex justify-center">
        <Action href={appLink} prominent>
          Add {who} in Echo
        </Action>
      </div>
      {favorites.length > 0 && (
        <section className="mt-12">
          <h2 className="text-lg font-semibold">{who} loves</h2>
          <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3">
            {favorites.map((it, i) => (
              <li key={i}>
                <a href={serviceURL(it, service)} target="_blank" rel="noopener noreferrer" className="group block">
                  <div className="transition group-active:scale-[0.97]">
                    <Art item={it} size={148} />
                  </div>
                  <p className="mt-2 truncate text-sm font-medium">{it.name}</p>
                  <p className="truncate text-sm text-[#F4F2EE]/60">{it.artists[0]}</p>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
      <GetTheApp
        appLink={appLink}
        title="Swap songs, keep score"
        body={`With Echo you'll remember every song ${who} puts you on to, send them yours, and see whose taste hits.`}
        openLabel={`Add ${who}`}
      />
    </Page>
  );
}

// MARK: Mix

function MixView({ mix, appLink }: { mix: SharedMix; appLink: string }) {
  const items = useEnriched(useStable(mix.items));
  const [service, setService] = useState<Service>("spotify");
  const who = firstName(mix.fromName);
  useTitle(`${mix.title} — a mix from ${who}`);
  const tiles = items.slice(0, 4);
  return (
    <Page color={items[0]?.color}>
      <Eyebrow>A mix from {mix.fromName}</Eyebrow>
      <div className="mt-8 flex items-end gap-5">
        <div className="grid h-36 w-36 shrink-0 grid-cols-2 overflow-hidden rounded-[18px] ring-1 ring-white/10">
          {tiles.length === 4 ? (
            tiles.map((it, i) =>
              it.artwork ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img key={i} src={it.artwork} alt="" className="h-full w-full object-cover" />
              ) : (
                <div key={i} style={{ background: `${it.color ?? "#2a2a2e"}` }} />
              )
            )
          ) : (
            <div className="col-span-2 row-span-2" style={{ background: items[0]?.color ?? ACCENT }} />
          )}
        </div>
        <div className="min-w-0">
          <h1 className="font-serif text-[1.9rem] font-semibold leading-tight">{mix.title}</h1>
          <p className="mt-1 text-[#F4F2EE]/65">{items.length} songs</p>
        </div>
      </div>
      {mix.note && <Quote text={mix.note} by={who} />}
      <div className="-ml-4 mt-6 flex flex-wrap items-center gap-1">
        <Action href={appLink} prominent>
          Save in Echo
        </Action>
      </div>
      <div className="mt-8 flex items-center gap-1 text-sm" role="radiogroup" aria-label="Open songs in">
        <span className="mr-2 text-[#F4F2EE]/55">Open songs in</span>
        {(["spotify", "appleMusic"] as Service[]).map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={service === s}
            onClick={() => setService(s)}
            className={`min-h-11 rounded-full px-3 font-semibold transition ${service === s ? "bg-[#FF7A45]/15" : "hover:bg-[#FF7A45]/10"}`}
            style={{ color: ACCENT }}
          >
            {s === "spotify" ? "Spotify" : "Apple Music"}
          </button>
        ))}
      </div>
      <ol className="mt-3">
        {items.map((it, i) => (
          <li key={i}>
            <a
              href={serviceURL(it, service)}
              target="_blank"
              rel="noopener noreferrer"
              className="-mx-3 flex items-center gap-3 rounded-2xl px-3 py-2 transition hover:bg-white/5 active:scale-[0.99]"
            >
              <span className="w-6 text-right text-sm tabular-nums text-[#F4F2EE]/40">{i + 1}</span>
              <Art item={it} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block truncate">{it.name}</span>
                <span className="block truncate text-sm text-[#F4F2EE]/60">{it.artists.join(", ")}</span>
              </span>
            </a>
          </li>
        ))}
      </ol>
      <GetTheApp
        appLink={appLink}
        title="Make mixes with your friends"
        body={`Echo builds mixes from the songs your friends put you on to — for them, from them, or blended with them.`}
        openLabel="Save this mix"
      />
    </Page>
  );
}

// MARK: States

function Loading() {
  return (
    <div className="flex min-h-dvh items-center justify-center" aria-busy>
      <div className="h-16 w-16 animate-ping rounded-full border border-[#FF7A45]/60 motion-reduce:animate-none" />
    </div>
  );
}

function Invalid() {
  return (
    <Page>
      <h1 className="mt-16 text-[2rem] font-bold tracking-tight">This link didn&apos;t come through whole</h1>
      <p className="mt-3 text-[1.02rem] leading-relaxed text-[#F4F2EE]/65">
        Some apps cut long links short. Ask your friend to send it again, or open it straight from Messages.
      </p>
      <div className="-ml-4 mt-6">
        <Action href={GET_APP_URL} prominent>
          Get Echo
        </Action>
      </div>
    </Page>
  );
}

// MARK: Hooks

/** Keeps an array identity stable for the life of the page (the share never changes once decoded). */
function useStable<T>(value: T): T {
  const [v] = useState(value);
  return v;
}

function useTitle(title: string) {
  useEffect(() => {
    document.title = title;
  }, [title]);
}
