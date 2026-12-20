// The app's version, written in one place only: mobile-runner/app.json
// (expo.version). Every call to the runner carries it in X-App-Version
// (src/api.ts), and the runner refuses an app older than it serves
// (test-runner/src/app-version.js), so the app shows "Update required"
// (App.tsx).
//
// Releasing a new app: raise expo.version, and Android's
// expo.android.versionCode by one (the number a phone uses to tell which
// build is newer). The gate checks both (tests/e2e/infra/mobile-app.spec.ts).

// app.json, read at build time (the JSON is packed into the app).
import appConfig from "../app.json";

// The header's name, and this app's version, like 1.0.0.
export const APP_VERSION_HEADER = "X-App-Version";
export const APP_VERSION: string = appConfig.expo.version;
