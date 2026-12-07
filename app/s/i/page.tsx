import type { Metadata } from "next";
import ShareLanding from "@/components/spotifriend/ShareLanding";

// The share itself is in the URL fragment, which never reaches the server,
// so this page is static and decodes everything in the browser.
export const metadata: Metadata = {
  title: "Add me on Spotifriend · Spotifriend",
  description: "Open it in Spotify or Apple Music, and keep track of who put you on with Spotifriend.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Add me on Spotifriend",
    description: "Sent with Spotifriend. Opens in Spotify or Apple Music.",
    siteName: "Spotifriend",
    type: "website",
  },
  referrer: "no-referrer",
};

export default function Page() {
  return <ShareLanding kind="i" />;
}
