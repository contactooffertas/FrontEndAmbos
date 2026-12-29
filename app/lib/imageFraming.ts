export type ImageRect = { x: number; y: number; width: number; height: number };

// Detect only opaque, nearly uniform black strips attached to an edge. A dark
// scene with no distinct boundary, transparent artwork, or an all-black image
// is deliberately left alone.
export function blackBarBounds(pixels: Uint8ClampedArray, width: number, height: number): ImageRect | null {
  if (width < 16 || height < 16 || pixels.length !== width * height * 4) return null;
  let left = 0, top = 0, right = width, bottom = height;

  function measure(horizontal: boolean, line: number, from: number, to: number) {
    let black = 0, bright = 0;
    for (let i = from; i < to; i++) {
      const x = horizontal ? i : line, y = horizontal ? line : i;
      const p = (y * width + x) * 4;
      if (pixels[p + 3] < 248) continue;
      const max = Math.max(pixels[p], pixels[p + 1], pixels[p + 2]);
      if (max <= 26) black++;
      if (max >= 75) bright++;
    }
    return { black: black / (to - from), bright: bright / (to - from) };
  }

  function strip(horizontal: boolean, reverse: boolean, start: number, end: number, from: number, to: number) {
    const dimension = end - start;
    const maxStrip = Math.floor(dimension * 0.47);
    const minimum = Math.max(2, Math.ceil(dimension * 0.025));
    const lineAt = (offset: number) => reverse ? end - 1 - offset : start + offset;
    let count = 0;
    while (count < maxStrip && measure(horizontal, lineAt(count), from, to).black >= 0.985) count++;
    if (count < minimum || count === maxStrip) return 0;

    // Require an abrupt, visible transition into the photograph. This keeps
    // black clothing, shadows and gradients at the original image edges.
    let transition = 0;
    for (let i = 0; i < Math.min(3, dimension - count); i++) {
      transition = Math.max(transition, measure(horizontal, lineAt(count + i), from, to).bright);
    }
    return transition >= 0.18 ? count : 0;
  }

  const upper = strip(true, false, 0, height, 0, width);
  const lower = strip(true, true, 0, height, 0, width);
  if (height - upper - lower >= height * 0.32) { top = upper; bottom = height - lower; }

  const start = strip(false, false, 0, width, top, bottom);
  const end = strip(false, true, 0, width, top, bottom);
  if (width - start - end >= width * 0.32) { left = start; right = width - end; }

  return left || top || right !== width || bottom !== height
    ? { x: left, y: top, width: right - left, height: bottom - top }
    : null;
}

// Small analysis canvas. Never upload or rewrite the stored photo; if the
// source cannot be inspected (e.g. an external server denies CORS), leave it
// unchanged. Use the full-resolution coordinates for the display crop.
export function imageContentRect(image: HTMLImageElement): ImageRect | null {
  const w = image.naturalWidth, h = image.naturalHeight;
  if (!w || !h) return null;
  const scale = Math.min(1, 192 / Math.max(w, h));
  const sample = document.createElement("canvas");
  sample.width = Math.max(1, Math.round(w * scale));
  sample.height = Math.max(1, Math.round(h * scale));
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  try {
    ctx.drawImage(image, 0, 0, sample.width, sample.height);
    const rect = blackBarBounds(ctx.getImageData(0, 0, sample.width, sample.height).data, sample.width, sample.height);
    if (!rect) return null;
    const x = Math.round(rect.x * w / sample.width);
    const y = Math.round(rect.y * h / sample.height);
    const right = Math.round((rect.x + rect.width) * w / sample.width);
    const bottom = Math.round((rect.y + rect.height) * h / sample.height);
    return { x, y, width: right - x, height: bottom - y };
  } catch {
    return null;
  }
}

export function displayCrop(image: HTMLImageElement, rect: ImageRect): string | null {
  const scale = Math.min(1, 1280 / Math.max(rect.width, rect.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(rect.width * scale));
  canvas.height = Math.max(1, Math.round(rect.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  try {
    ctx.drawImage(image, rect.x, rect.y, rect.width, rect.height, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.92);
  } catch {
    return null;
  }
}

export function fitForFrame(imageWidth: number, imageHeight: number, frameWidth: number, frameHeight: number): "cover" | "contain" {
  if (!imageWidth || !imageHeight || !frameWidth || !frameHeight) return "contain";
  const relative = (imageWidth / imageHeight) / (frameWidth / frameHeight);
  // Keep particularly wide/tall logos or products readable.
  return Math.min(relative, 1 / relative) >= 0.58 ? "cover" : "contain";
}

export function isUserImage(src: string) {
  // Do not alter branding, generic placeholders, SVGs or decorative images.
  if (!src || /^(\/assets\/|\/[^/]+\.svg(?:[?#]|$))/.test(src)) return false;
  if (/^data:image\/svg\+xml/i.test(src)) return false;
  if (/^(data:image\/|blob:)/i.test(src)) return true;
  try {
    const url = new URL(src, "https://www.rosariomarket.com.ar");
    return /^https?:$/.test(url.protocol) &&
      !url.pathname.startsWith("/assets/") &&
      !/\.svg$/i.test(url.pathname) &&
      !["ui-avatars.com", "via.placeholder.com", "placehold.co"].includes(url.hostname);
  } catch { return false; }
}
