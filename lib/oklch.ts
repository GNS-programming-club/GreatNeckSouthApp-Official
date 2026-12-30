import { parseColor, toHex } from './color.ts';

export type Oklch = { lightness: number; chroma: number; hue: number };

type Oklab = { lightness: number; greenRed: number; blueYellow: number };

const GAMUT_SEARCH_STEPS = 24;
const COLORFUL_MINIMUM_CHROMA = 0.05;
const GAMUT_TOLERANCE = 0.0001;

function toLinear(channel: number) {
  const value = channel / 255;

  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function fromLinear(value: number) {
  const encoded = value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;

  return encoded * 255;
}

function toOklab(color: string): Oklab {
  const { red, green, blue } = parseColor(color);
  const [linearRed, linearGreen, linearBlue] = [red, green, blue].map(toLinear);
  const long = Math.cbrt(
    0.4122214708 * linearRed + 0.5363325363 * linearGreen + 0.0514459929 * linearBlue
  );
  const medium = Math.cbrt(
    0.2119034982 * linearRed + 0.6806995451 * linearGreen + 0.1073969566 * linearBlue
  );
  const short = Math.cbrt(
    0.0883024619 * linearRed + 0.2817188376 * linearGreen + 0.6299787005 * linearBlue
  );

  return {
    lightness: 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short,
    greenRed: 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short,
    blueYellow: 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short,
  };
}

function oklabToLinear({ lightness, greenRed, blueYellow }: Oklab) {
  const long = (lightness + 0.3963377774 * greenRed + 0.2158037573 * blueYellow) ** 3;
  const medium = (lightness - 0.1055613458 * greenRed - 0.0638541728 * blueYellow) ** 3;
  const short = (lightness - 0.0894841775 * greenRed - 1.291485548 * blueYellow) ** 3;

  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
}

function oklchToLinear({ lightness, chroma, hue }: Oklch) {
  const radians = (hue * Math.PI) / 180;

  return oklabToLinear({
    lightness,
    greenRed: chroma * Math.cos(radians),
    blueYellow: chroma * Math.sin(radians),
  });
}

function isDisplayable(channels: number[]) {
  return channels.every((channel) => channel >= -GAMUT_TOLERANCE && channel <= 1 + GAMUT_TOLERANCE);
}

export function toOklch(color: string): Oklch {
  const { lightness, greenRed, blueYellow } = toOklab(color);
  const hue = (Math.atan2(blueYellow, greenRed) * 180) / Math.PI;

  return { lightness, chroma: Math.hypot(greenRed, blueYellow), hue: (hue + 360) % 360 };
}

export function fromOklch(color: Oklch): string {
  const lightness = Math.min(1, Math.max(0, color.lightness));
  let displayableChroma = 0;
  let tooVividChroma = color.chroma;

  if (isDisplayable(oklchToLinear({ ...color, lightness }))) {
    displayableChroma = color.chroma;
  } else {
    for (let step = 0; step < GAMUT_SEARCH_STEPS; step++) {
      const middle = (displayableChroma + tooVividChroma) / 2;

      if (isDisplayable(oklchToLinear({ lightness, chroma: middle, hue: color.hue }))) {
        displayableChroma = middle;
      } else {
        tooVividChroma = middle;
      }
    }
  }

  const [red, green, blue] = oklchToLinear({
    lightness,
    chroma: displayableChroma,
    hue: color.hue,
  }).map((channel) => fromLinear(Math.min(1, Math.max(0, channel))));

  return toHex({ red, green, blue, alpha: 1 });
}

export function perceptualDistance(first: string, second: string) {
  const start = toOklab(first);
  const end = toOklab(second);

  return Math.hypot(
    start.lightness - end.lightness,
    start.greenRed - end.greenRed,
    start.blueYellow - end.blueYellow
  );
}

function signedHueGap(from: number, to: number) {
  return ((to - from + 540) % 360) - 180;
}

function mixOklab(from: string, to: string, amount: number) {
  const start = toOklab(from);
  const end = toOklab(to);
  const greenRed = start.greenRed + (end.greenRed - start.greenRed) * amount;
  const blueYellow = start.blueYellow + (end.blueYellow - start.blueYellow) * amount;

  return fromOklch({
    lightness: start.lightness + (end.lightness - start.lightness) * amount,
    chroma: Math.hypot(greenRed, blueYellow),
    hue: ((Math.atan2(blueYellow, greenRed) * 180) / Math.PI + 360) % 360,
  });
}

export function mixOklch(from: string, to: string, amount: number) {
  if (amount <= 0) {
    return toHex(parseColor(from));
  }

  if (amount >= 1) {
    return toHex(parseColor(to));
  }

  const start = toOklch(from);
  const end = toOklch(to);

  if (start.chroma < COLORFUL_MINIMUM_CHROMA || end.chroma < COLORFUL_MINIMUM_CHROMA) {
    return mixOklab(from, to, amount);
  }

  return fromOklch({
    lightness: start.lightness + (end.lightness - start.lightness) * amount,
    chroma: start.chroma + (end.chroma - start.chroma) * amount,
    hue: (start.hue + signedHueGap(start.hue, end.hue) * amount + 360) % 360,
  });
}
