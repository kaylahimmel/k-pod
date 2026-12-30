const fs = require('fs');
const path = require('path');
const {
  IOSConfig,
  withDangerousMod,
  withXcodeProject,
} = require('expo/config-plugins');

// Keep in step with primary in LIGHT_COLORS and DARK_COLORS in
// src/constants/Colors.ts. This file runs in Node during prebuild, so it can't
// import the app's TypeScript.
const LIGHT = '#6E34D8';
const DARK = '#A97BFF';
const ASSET_NAME = 'AccentColor';

const toComponents = (hex) => ({
  red: `0x${hex.slice(1, 3)}`,
  green: `0x${hex.slice(3, 5)}`,
  blue: `0x${hex.slice(5, 7)}`,
  alpha: '1.000',
});

const toColor = (hex, appearances) => ({
  idiom: 'universal',
  ...(appearances && { appearances }),
  color: { 'color-space': 'srgb', components: toComponents(hex) },
});

// iOS draws some things itself: the cursor and selection in text fields, and
// the buttons in alerts. They use the app's accent color, which is Apple's
// blue unless the app names its own. This adds that color to the app's asset
// catalog, with a dark version, and points the Xcode build setting at it.
module.exports = function withIosAccentColor(config) {
  const withAsset = withDangerousMod(config, [
    'ios',
    (modConfig) => {
      const { projectRoot } = modConfig.modRequest;
      const folder = path.join(
        IOSConfig.Paths.getSourceRoot(projectRoot),
        'Images.xcassets',
        `${ASSET_NAME}.colorset`,
      );
      fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(
        path.join(folder, 'Contents.json'),
        JSON.stringify(
          {
            colors: [
              toColor(LIGHT),
              toColor(DARK, [{ appearance: 'luminosity', value: 'dark' }]),
            ],
            info: { author: 'expo', version: 1 },
          },
          null,
          2,
        ),
      );
      return modConfig;
    },
  ]);

  return withXcodeProject(withAsset, (projectConfig) => {
    projectConfig.modResults.updateBuildProperty(
      'ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME',
      ASSET_NAME,
    );
    return projectConfig;
  });
};
