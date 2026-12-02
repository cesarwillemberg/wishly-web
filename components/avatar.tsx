"use client";

import Image from "next/image";
import { useState } from "react";

/** Shows the photo when there is one; otherwise (or if it fails to load) the first letter. */
export function Avatar({
  name,
  size = 36,
  src = null,
}: {
  name: string;
  size?: number;
  src?: string | null;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const letter = name.trim().charAt(0).toUpperCase() || "?";
  if (src && failedSrc !== src) {
    return (
      <Image
        src={src}
        alt=""
        aria-hidden
        width={size}
        height={size}
        unoptimized
        className="shrink-0 rounded-full bg-line object-cover"
        style={{ width: size, height: size }}
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full bg-avatar font-bold text-brand-cream"
      style={{ width: size, height: size, fontSize: size < 32 ? 12 : size > 60 ? 28 : 14 }}
    >
      {letter}
    </span>
  );
}
