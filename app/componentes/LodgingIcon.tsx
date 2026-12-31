import type { CSSProperties } from "react";

type LodgingIconProps = {
  size?: number | string;
  className?: string;
  style?: CSSProperties;
};

/** Decorative hotel artwork shared by lodging navigation and screens. */
export default function LodgingIcon({ size = 24, className, style }: LodgingIconProps) {
  const dimension = Number(size) || 24;
  return (
    <img
      src="/assets/cadeteria/lodging.webp"
      alt=""
      aria-hidden="true"
      width={dimension}
      height={dimension}
      className={className}
      decoding="async"
      style={{ display: "block", objectFit: "contain", flexShrink: 0, maxWidth: "100%", ...style }}
    />
  );
}
