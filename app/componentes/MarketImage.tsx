"use client";

import { useRef, useState, type ComponentPropsWithoutRef, type SyntheticEvent } from "react";
import { displayCrop, fitForFrame, imageContentRect, isUserImage } from "../lib/imageFraming";

type Framing = "cover" | "contain" | "adaptive";
type MarketImageProps = Omit<ComponentPropsWithoutRef<"img">, "src"> & {
  src?: string | null;
  framing?: Framing;
};

type Cached = { crop: string | null; width: number; height: number };
const cache = new Map<string, Cached>();
let cachedBytes = 0;
const maxCacheBytes = 6 * 1024 * 1024;

function remember(key: string, value: Cached) {
  // Public Cloudinary URLs can be reused safely when a card is shown again.
  // Keep the cache small and never retain upload previews or private images.
  if (!key.startsWith("https://res.cloudinary.com/") || !key.includes("/image/upload/") ||
      key.length > 2000 || key.includes("?") || key.includes("/s--")) return;
  const bytes = value.crop?.length || 0;
  if (bytes > maxCacheBytes) return;
  cachedBytes -= cache.get(key)?.crop?.length || 0;
  cache.delete(key);
  cache.set(key, value);
  cachedBytes += bytes;
  while (cache.size > 100 || cachedBytes > maxCacheBytes) {
    const first = cache.keys().next().value;
    if (first === undefined) break;
    cachedBytes -= cache.get(first)?.crop?.length || 0;
    cache.delete(first);
  }
}

function FramedPhoto({ src, framing, style, onLoad, onError, crossOrigin, ...props }: MarketImageProps) {
  const original = src || "";
  const shouldInspect = isUserImage(original);
  const [anonymous, setAnonymous] = useState(shouldInspect && /^(https?:)?\/\//i.test(original));
  const [cropped, setCropped] = useState<string | null>(null);
  const [adaptiveFit, setAdaptiveFit] = useState<"contain" | "cover">("contain");
  const processed = useRef(false);
  const cropFailed = useRef(false);

  function applyFit(image: HTMLImageElement, width: number, height: number) {
    if (framing !== "adaptive") return;
    const frame = image.getBoundingClientRect();
    setAdaptiveFit(fitForFrame(width, height, frame.width, frame.height));
  }

  function loaded(event: SyntheticEvent<HTMLImageElement>) {
    const image = event.currentTarget;
    if (!processed.current && !cropped && shouldInspect && isUserImage(image.currentSrc || image.src)) {
      processed.current = true;
      const prior = cache.get(original);
      if (prior) {
        applyFit(image, prior.width, prior.height);
        if (prior.crop) setCropped(prior.crop);
      } else {
        const rect = imageContentRect(image);
        const crop = rect ? displayCrop(image, rect) : null;
        const width = crop && rect ? rect.width : image.naturalWidth;
        const height = crop && rect ? rect.height : image.naturalHeight;
        applyFit(image, width, height);
        // A non-CORS load may not be inspected. Do not cache that result.
        if (anonymous || !/^(https?:)?\/\//i.test(original)) remember(original, { crop, width, height });
        if (crop) setCropped(crop);
      }
    } else if (framing === "adaptive") {
      applyFit(image, image.naturalWidth, image.naturalHeight);
    }
    onLoad?.(event);
  }

  function failed(event: SyntheticEvent<HTMLImageElement>) {
    if (cropped && !cropFailed.current) {
      cropFailed.current = true;
      const prior = cache.get(original);
      cachedBytes -= prior?.crop?.length || 0;
      cache.delete(original);
      setCropped(null);
      return;
    }
    if (anonymous && !crossOrigin) {
      // Some image hosts refuse anonymous CORS requests. Retain their usable
      // original instead of showing a broken thumbnail.
      setAnonymous(false);
      return;
    }
    onError?.(event);
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...props}
      key={cropped ? "cropped" : anonymous ? "cors" : "original"}
      src={cropped || src || undefined}
      crossOrigin={cropped ? undefined : crossOrigin || (anonymous ? "anonymous" : undefined)}
      style={{ objectPosition: "center", ...style, ...(framing ? { objectFit: framing === "adaptive" ? adaptiveFit : framing } : {}) }}
      onLoad={loaded}
      onError={failed}
    />
  );
}

// Reset the crop and fallback state whenever an uploaded or listed image changes.
export default function MarketImage(props: MarketImageProps) {
  return <FramedPhoto key={props.src || ""} {...props} />;
}
