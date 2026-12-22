// WebGL uses normalized RGB components; Canvas 2D appends alpha to a CSS colour.
function hex(rgb) {
  return '#' + rgb.map(c => Math.round(c * 255).toString(16).padStart(2, '0')).join('');
}

function glass(tint, alt, dye) {
  return { tint, alt, dye, dark: hex(tint), light: hex(dye) };
}

export const materials = {
  coral: glass([1, .165, .115], [1, .51, .092], [.99, .31, .095]),
  teal: glass([.015, .94, .84], [.02, .67, .91], [0, .68, .59]),
  blue: glass([.11, .52, 1], [.34, .24, .98], [.105, .43, .98]),
  cyan: glass([.12, .87, .96], [.06, .55, .88], [0, .57, .72]),
  lavender: glass([.75, .52, 1], [.48, .34, .96], [.55, .3, .88]),
  mint: glass([.18, .95, .76], [.04, .75, .72], [0, .62, .49]),
  ice: glass([.557, .835, 1], [.886, .961, 1], [.275, .604, .784]),
};
