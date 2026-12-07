/** Where "Get the Echo app" goes. Defaults to the Mac download on GitHub; set NEXT_PUBLIC_SPOTIFRIEND_APP_URL to the App Store link once it is live. */
export const GET_APP_URL = process.env.NEXT_PUBLIC_SPOTIFRIEND_APP_URL || "https://github.com/wmasse/echo-app/releases/latest";

/** Apple Developer Team ID for universal links (apple-app-site-association). */
export const APPLE_TEAM_ID = process.env.APPLE_TEAM_ID || "TEAMID";

export const BUNDLE_IDS = ["app.spotifriend.ios", "app.spotifriend.mac"];
