export interface Swatch { name: string; hex: string }

export function readColour(value?: string) {
  if (!value || !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value)) return null;
  const hex = value.slice(1).toLowerCase();
  return '#' + (hex.length === 3 ? [...hex].map(c => c + c).join('') : hex);
}

// Compare finishes in OKLab, where similar visual differences have similar distances.
function lab(hex: string) {
  const [r, g, b] = [1, 3, 5].map(start => {
    const v = parseInt(hex.slice(start, start + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(.4122214708*r + .5363325363*g + .0514459929*b);
  const m = Math.cbrt(.2119034982*r + .6806995451*g + .1073969566*b);
  const s = Math.cbrt(.0883024619*r + .2817188376*g + .6299787005*b);
  return [.2104542553*l + .793617785*m - .0040720468*s,
    1.9779984951*l - 2.428592205*m + .4505937099*s,
    .0259040371*l + .7827717662*m - .808675766*s];
}

export function compareFinish(value: string, palette: Swatch[]) {
  const hex = readColour(value);
  if (!hex || !palette.length) return null;
  const colour = lab(hex);
  const ranked = palette.flatMap(swatch => {
    const valid = readColour(swatch.hex);
    if (!valid) return [];
    const target = lab(valid);
    return [{ swatch, distance: Math.hypot(...colour.map((v, i) => v - target[i])) }];
  }).sort((a, b) => a.distance - b.distance);
  if (!ranked.length) return null;
  // A design tolerance for approximate finish matching.
  return { matches: ranked[0].distance <= .12, suggestions: ranked.slice(0, 3).map(r => r.swatch) };
}
