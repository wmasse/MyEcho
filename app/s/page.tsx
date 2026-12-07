import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Echo for iPhone and Mac",
  description: "Remember which friend put you on to every song. For iPhone and Mac, with Spotify or Apple Music.",
};

export default function EchoPage() {
  return (
    <main className="relative min-h-dvh overflow-hidden bg-[#0C0C0E] text-[#F4F2EE]">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[60vh]"
        style={{ background: "radial-gradient(ellipse 120% 70% at 50% 0%, #FF7A4555, #FF7A4515 55%, transparent 100%)" }}
      />
      <div className="relative mx-auto flex min-h-dvh max-w-[34rem] flex-col justify-center px-5 py-16">
        <p className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-[#F4F2EE]/65">Echo for iPhone and Mac · coming soon</p>
        <h1 className="mt-4 text-[2.6rem] font-bold leading-[1.05] tracking-tight">Remember who put you on.</h1>
        <p className="mt-4 font-serif text-[1.3rem] italic leading-snug">
          “you NEED the bridge at 2:10”
        </p>
        <p className="mt-6 text-[1.05rem] leading-relaxed text-[#F4F2EE]/70">
          Echo keeps every song your friends send you, credited to them, so you can see whose taste hits, send
          songs back, and build mixes together. For iPhone and Mac, with Spotify, Apple Music, or neither.
        </p>
      </div>
    </main>
  );
}
