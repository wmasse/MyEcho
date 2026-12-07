import { APPLE_TEAM_ID, BUNDLE_IDS } from "@/lib/spotifriend/config";

/*
 * Universal links for Echo share pages (Spotifriend links) (/s/p, /s/i, /s/m): with the
 * app installed they open straight in it, fragment and all. Static, so it's
 * prerendered at build time. Apple fetches it through its CDN, which needs
 * a 200 with JSON and no redirects.
 */
export function GET() {
  const appIDs = BUNDLE_IDS.map((id) => `${APPLE_TEAM_ID}.${id}`);
  return Response.json(
    {
      applinks: {
        details: [
          {
            appIDs,
            components: [
              { "/": "/s/p", comment: "A song someone sent" },
              { "/": "/s/i", comment: "An invite" },
              { "/": "/s/m", comment: "A shared mix" },
            ],
          },
        ],
      },
    },
    { headers: { "Cache-Control": "public, max-age=3600" } }
  );
}
