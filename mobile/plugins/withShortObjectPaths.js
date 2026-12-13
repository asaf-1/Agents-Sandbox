// An Expo config plugin: tells CMake to keep each compiled file's path under
// 240 characters, so the Android build works on Windows, where a path may be
// at most 260 characters long.
//
// Why: React Native builds the C++ of some packages (safe area, icons,
// navigation) inside the app, and CMake names each compiled file after the
// full path of its source. From a project under Desktop\Agents-Playground
// those names reached about 370 characters and the build stopped with
// "Filename longer than 260 characters" (found 2026-12-13). With
// CMAKE_OBJECT_PATH_MAX set, CMake shortens a long name by itself (part of it
// becomes a short hash). Nothing else changes, and no Windows setting is
// touched.
//
// It is a plugin, not an edit to android/app/build.gradle, because that file
// is made fresh by `expo prebuild` (mobile/app.json lists this plugin).

// Expo's helper for changing app/build.gradle while prebuild writes it.
const { withAppBuildGradle } = require("expo/config-plugins");

// The block added at the end of app/build.gradle, and a mark so it is added
// once only.
const MARK = "// withShortObjectPaths";
const BLOCK = `
${MARK}: CMake keeps compiled files' paths under Windows' 260-character limit.
android {
    defaultConfig {
        externalNativeBuild {
            cmake {
                arguments "-DCMAKE_OBJECT_PATH_MAX=240"
            }
        }
    }
}
`;

module.exports = function withShortObjectPaths(config) {
  return withAppBuildGradle(config, (gradle) => {
    if (!gradle.modResults.contents.includes(MARK)) {
      gradle.modResults.contents += BLOCK;
    }
    return gradle;
  });
};
