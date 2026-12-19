// An Expo config plugin: tells CMake to keep each compiled file's path under
// 250 characters, so the Android build works on Windows, where a path may be
// at most 260 characters long. The bank app has the same plugin
// (mobile/plugins/withShortObjectPaths.js, which explains it in full) at 240.
//
// Why 250 here: CMake shortens a path by turning its folders into a 32-letter
// code, but the build folder and the file's own name stay. This app's folder
// name is longer than the bank app's, so at 240 some names could not be made
// short enough and were left as they were, about 360 characters, and the build
// stopped with "Filename longer than 260 characters" (2026-12-19).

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
                arguments "-DCMAKE_OBJECT_PATH_MAX=250"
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
