const {
  AndroidConfig,
  withAndroidColors,
  withAndroidColorsNight,
  withAndroidStyles,
} = require('expo/config-plugins');

// Keep in step with LIGHT_COLORS.primary in src/constants/Colors.ts. This file runs
// in Node during prebuild, so it can't import the app's TypeScript.
const ACCENT_COLOR = '#6E34D8';
// Lighter than DARK_COLORS.primary: Android's dark alerts are a lighter gray
// (#424242) than our cards, and this is 5.0:1 on it
const ACCENT_COLOR_NIGHT = '#C4A8FF';
const COLOR_NAME = 'colorAccent';

// Native Android Alert buttons use the theme's colorAccent. The app never set
// one, so they fell back to a default green. app.json's `primaryColor` only
// sets colorPrimary, which is a different color.
module.exports = function withAndroidAccentColor(config) {
  const withColor = withAndroidColors(config, (colorsConfig) => {
    colorsConfig.modResults = AndroidConfig.Colors.assignColorValue(
      colorsConfig.modResults,
      { name: COLOR_NAME, value: ACCENT_COLOR },
    );
    return colorsConfig;
  });

  const withNightColor = withAndroidColorsNight(withColor, (nightConfig) => {
    nightConfig.modResults = AndroidConfig.Colors.assignColorValue(
      nightConfig.modResults,
      { name: COLOR_NAME, value: ACCENT_COLOR_NIGHT },
    );
    return nightConfig;
  });

  return withAndroidStyles(withNightColor, (stylesConfig) => {
    stylesConfig.modResults = AndroidConfig.Styles.assignStylesValue(
      stylesConfig.modResults,
      {
        add: true,
        parent: AndroidConfig.Styles.getAppThemeGroup(),
        name: COLOR_NAME,
        value: `@color/${COLOR_NAME}`,
      },
    );
    return stylesConfig;
  });
};
