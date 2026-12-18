"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { LITTLE_BIRD_ASSET } from "@/lib/garden/assets";
import { trimTransparentMargins } from "@/lib/garden/trim-image";

interface TreeTopBirdButtonProps {
  onClick: () => void;
  style?: CSSProperties;
}

export function TreeTopBirdButton({ onClick, style }: TreeTopBirdButtonProps) {
  const [failed, setFailed] = useState(false);
  const [trimmedUrl, setTrimmedUrl] = useState<string | null>(null);

  const imgSrc = trimmedUrl ?? LITTLE_BIRD_ASSET.imagePath;

  useEffect(() => {
    let active = true;
    trimTransparentMargins(LITTLE_BIRD_ASSET.imagePath).then((res) => {
      if (active && res) {
        setTrimmedUrl(res.url);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <button
      type="button"
      onClick={onClick}
      title="화원 성장 한눈에 보기"
      aria-label="화원 성장 한눈에 보기"
      style={style}
      className="absolute z-40 pointer-events-auto cursor-pointer hover:scale-110 transition-transform"
    >
      {failed ? (
        <svg
          width="44"
          height="44"
          viewBox="0 0 36 36"
          fill="none"
          stroke="#18181b"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path
            d="M10 22 C10 14, 18 10, 24 14 C27 16, 28 20, 24 24 C19 27, 12 26, 10 22 Z"
            fill="#ffffff"
          />
          <path d="M25 16l4 1.5-4 2" />
          <circle cx="22" cy="16" r="1" fill="#18181b" />
          <path d="M16 25v4M20 25v4" />
        </svg>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imgSrc}
          alt={LITTLE_BIRD_ASSET.species_name}
          onError={() => setFailed(true)}
          className="w-11 h-11 sm:w-12 sm:h-12 object-contain select-none"
        />
      )}
    </button>
  );
}
