// The app's settings are app.json. The live build (APP_TARGET=live, set only by
// scripts/mobile/test.js --live) changes three of them: its name and its Android
// id, so it is a second app beside the one the tests use and the two are never
// mixed up, and HTTPS only.

module.exports = ({ config }) => {
  if (process.env.APP_TARGET !== "live") return config;
  return {
    ...config,
    name: `${config.name} Live`,
    scheme: `${config.scheme}live`,
    android: { ...config.android, package: `${config.android.package}.live` },
    plugins: config.plugins.map((plugin) =>
      Array.isArray(plugin) && plugin[0] === "expo-build-properties"
        ? [plugin[0], { android: { usesCleartextTraffic: false } }]
        : plugin,
    ),
  };
};
