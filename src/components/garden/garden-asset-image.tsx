"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { trimTransparentMargins } from "@/lib/garden/trim-image";

interface GardenAssetImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  autoTrim?: boolean;
}

export function GardenAssetImage({
  src,
  alt,
  className,
  fallbackLabel,
  autoTrim = true,
}: GardenAssetImageProps) {
  const [failed, setFailed] = useState(false);
  const [trimmedUrl, setTrimmedUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (!autoTrim) return;

    trimTransparentMargins(src).then((res) => {
      if (active && res) {
        setTrimmedUrl(res.url);
      }
    });

    return () => {
      active = false;
    };
  }, [src, autoTrim]);

  if (failed) {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-xl border border-dashed border-zinc-400 bg-[#fbfaf7] text-[11px] text-zinc-500 p-2 text-center",
          className
        )}
      >
        {fallbackLabel ?? alt}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={trimmedUrl ?? src}
      alt={alt}
      onError={() => setFailed(true)}
      className={cn("object-contain select-none", className)}
    />
  );
}
