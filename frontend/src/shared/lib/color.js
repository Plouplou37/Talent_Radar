/** Dark or light text, whichever reads on this colour ('#RRGGBB'). */
export const readableOn = hex => {
  const value = /^#?([0-9a-f]{6})$/i.exec(hex || '')?.[1];
  if (!value) return '#ffffff';
  const [r, g, b] = [0, 2, 4].map(index => parseInt(value.slice(index, index + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#0b0e13' : '#ffffff';
};

/** The background of a crest or an avatar: the colour, darker towards the corner. */
export const colorGradient = hex =>
  `linear-gradient(145deg, ${hex}, color-mix(in srgb, ${hex} 60%, #0b0e13))`;
