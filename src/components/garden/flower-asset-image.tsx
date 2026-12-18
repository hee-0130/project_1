"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { trimTransparentMargins } from "@/lib/garden/trim-image";

interface FlowerAssetImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function FlowerAssetImage({
  src,
  alt,
  className,
}: FlowerAssetImageProps) {
  const [failed, setFailed] = useState(false);
  const [trimmedUrl, setTrimmedUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    trimTransparentMargins(src).then((res) => {
      if (active && res) {
        setTrimmedUrl(res.url);
      }
    });
    return () => {
      active = false;
    };
  }, [src]);

  if (failed) {
    return (
      <svg
        viewBox="0 0 36 44"
        fill="none"
        stroke="#18181b"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={cn("select-none", className)}
        aria-label={alt}
      >
        <path d="M18 40V18" />
        <path d="M18 30c-5 0-8-3-8-6 4 0 8 2 8 6Z" fill="#ffffff" />
        <path d="M18 26c5 0 8-3 8-6-4 0-8 2-8 6Z" fill="#ffffff" />
        <circle cx="18" cy="13" r="4" fill="#ffffff" />
        <circle cx="18" cy="7" r="2.5" fill="#ffffff" />
        <circle cx="12" cy="13" r="2.5" fill="#ffffff" />
        <circle cx="24" cy="13" r="2.5" fill="#ffffff" />
      </svg>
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
