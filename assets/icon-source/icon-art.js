// K-Pod icon: one tall stem bar, then five wave bars growing outward like a
// K's arms. Bars are evenly spaced and the whole mark is centered in 1024.
const PITCH = 116; // bar centre to bar centre
const W = 64; // bar width (gap = PITCH - W = 52)
const HEIGHTS = [600, 176, 272, 380, 490, 600]; // stem, then the wave
const span = PITCH * (HEIGHTS.length - 1) + W;
const left = (1024 - span) / 2;
const bars = (fill, scale = 1) =>
  HEIGHTS.map((h0, i) => {
    const h = h0 * scale;
    const x = 512 + (left + W / 2 + i * PITCH - 512) * scale - (W * scale) / 2;
    return `<rect x="${x}" y="${512 - h / 2}" width="${W * scale}" height="${h}" rx="${(W * scale) / 2}" fill="${fill}"/>`;
  }).join('');
const defs = `<defs>
  <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E35FD6"/><stop offset="0.3" stop-color="#B44CF0"/><stop offset="0.68" stop-color="#6E34D8"/><stop offset="1" stop-color="#4527B8"/></linearGradient>
  <filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="16" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
</defs>`;
module.exports = {
  // App Store / iOS icon: full square, no transparency
  icon: `${defs}<rect width="1024" height="1024" fill="url(#g)"/><g filter="url(#glow)">${bars('#FFFFFF')}</g>`,
  // Splash and Android foreground: white mark on transparent. Android crops the
  // outer third of an adaptive icon, so the mark is shrunk to fit its safe zone
  glyph: `${defs}<g filter="url(#glow)">${bars('#FFFFFF')}</g>`,
  'adaptive-foreground': `${defs}<g filter="url(#glow)">${bars('#FFFFFF', 0.62)}</g>`,
  'adaptive-background': `${defs}<rect width="1024" height="1024" fill="url(#g)"/>`,
};
