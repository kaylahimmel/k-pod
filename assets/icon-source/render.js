/* global __dirname */
// Redraws the app icon PNGs in assets/ from the shapes in icon-art.js.
// Needs Playwright's Chromium (not a project dependency, so nothing extra
// installs for everyone): run `npx -y -p playwright node assets/icon-source/render.js`
// from the repo root, after `npx playwright install chromium` once.
// The App Store icon must have no transparency, so icon.png is flattened.
const path = require('path');
const { chromium } = require('playwright');
const art = require('./icon-art.js');

const OUTPUTS = {
  icon: 'icon.png', // iOS + App Store, full square
  glyph: 'splash-icon.png', // white mark on transparent, for the splash screen
  'adaptive-foreground': 'adaptive-icon.png', // Android, mark inside the safe zone
  'adaptive-background': 'adaptive-icon-background.png', // Android, gradient
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1024, height: 1024 },
  });
  for (const [key, file] of Object.entries(OUTPUTS)) {
    await page.setContent(
      `<html><body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${art[key]}</svg></body></html>`,
    );
    await page.screenshot({
      path: path.join(__dirname, '..', file),
      omitBackground: key === 'glyph' || key === 'adaptive-foreground',
    });
  }
  await browser.close();
})();
