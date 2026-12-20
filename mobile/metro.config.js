// How the app's code is packed (Expo's usual way), with one choice: the live
// build (APP_TARGET=live, set only by scripts/mobile/test.js --live) takes a
// file's .live.ts version where there is one. There is one: src/address.live.ts,
// the live site's address.

const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
if (process.env.APP_TARGET === "live") {
  config.resolver.sourceExts = ["live.ts", ...config.resolver.sourceExts];
}

module.exports = config;
