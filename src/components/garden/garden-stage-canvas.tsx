"use client";

import type { ReactNode } from "react";
import {
  computeGardenPlacement,
  resolveAssetLayout,
  type CollectedGardenAsset,
  type GardenLayoutPreset,
} from "@/lib/garden/layout-presets";

export interface GardenStageCanvasProps {
  mode: "admin" | "user";
  preset: GardenLayoutPreset;
  assets: CollectedGardenAsset[];
  /** user 모드에서 노출할 에셋 키 집합 (미지정 시 전체 노출) */
  visibleKeys?: Set<string>;
  /** admin 모드 전용: 숨김/잠금/선택 상태 */
  hiddenIds?: Record<string, boolean>;
  lockedIds?: Record<string, boolean>;
  selectedAssetKey?: string | null;
  onSelectAsset?: (key: string) => void;
  onAssetPointerDown?: (e: React.PointerEvent, asset: CollectedGardenAsset) => void;
  onAssetPointerMove?: (e: React.PointerEvent) => void;
  onAssetPointerUp?: (e: React.PointerEvent) => void;
  onAssetClick?: (asset: CollectedGardenAsset) => void;
  /** 추가 레이어 (나무, 꽃, 하늘 곤충, UI 오버레이 등) */
  children?: ReactNode;
}

export function getAssetBaseLeftPercent(_kind: CollectedGardenAsset["kind"]): number {
  return 50;
}

export function GardenStageCanvas({
  mode,
  preset,
  assets,
  visibleKeys,
  hiddenIds = {},
  lockedIds = {},
  selectedAssetKey,
  onSelectAsset,
  onAssetPointerDown,
  onAssetPointerMove,
  onAssetPointerUp,
  onAssetClick,
  children,
}: GardenStageCanvasProps) {
  const isAdmin = mode === "admin";

  return (
    <div
      className={`relative w-full h-full ${
        isAdmin ? "overflow-hidden" : ""
      }`}
    >
      {/* 화원 지면선 (ground-line): bottom: 150px 고정 */}
      <div
        className="boil-line absolute inset-x-0 bottom-[150px] h-[2px] bg-neutral-900 z-[1]"
        aria-hidden="true"
      />

      {children}

      {/* 모든 에셋(동물·과금동물·우체통·팻말·개미굴·little_bird) 단일 좌표계 렌더링 */}
      {assets.map((asset) => {
        const itemId = `asset:${asset.key}`;
        if (isAdmin && hiddenIds[itemId]) return null;
        if (!isAdmin && visibleKeys && !visibleKeys.has(asset.key)) return null;

        const layout = resolveAssetLayout(preset, asset.key, asset.kind);
        const isSelected = isAdmin && selectedAssetKey === asset.key;
        const isLocked = isAdmin && Boolean(lockedIds[itemId]);
        const baseLeftPct = getAssetBaseLeftPercent(asset.kind);

        const style = computeGardenPlacement({
          baseLeftPercent: baseLeftPct,
          offsetX: layout.offsetX,
          rootSinkPx: layout.rootSinkPx,
          scale: layout.scale,
          zIndex: isSelected ? Math.max(layout.zIndex, 30) : layout.zIndex,
        });

        return (
          <div
            key={asset.key}
            style={style}
            title={asset.label}
            onClick={() => {
              if (!isAdmin && onAssetClick) onAssetClick(asset);
            }}
            onPointerDown={
              isAdmin
                ? (e) => {
                    onSelectAsset?.(asset.key);
                    if (!isLocked) onAssetPointerDown?.(e, asset);
                  }
                : undefined
            }
            onPointerMove={isAdmin && isSelected && !isLocked ? onAssetPointerMove : undefined}
            onPointerUp={isAdmin && isSelected && !isLocked ? onAssetPointerUp : undefined}
            className={`absolute rounded ${
              isAdmin
                ? isLocked
                  ? "cursor-not-allowed opacity-85"
                  : "cursor-grab active:cursor-grabbing"
                : onAssetClick
                ? "cursor-pointer"
                : "pointer-events-none"
            } ${
              isSelected
                ? "border border-dashed border-blue-600/90 bg-blue-50/20"
                : isAdmin
                ? "hover:border hover:border-dashed hover:border-zinc-400"
                : ""
            }`}
          >
            <img
              src={asset.imagePath}
              alt={asset.label}
              className={`w-auto object-contain ${
                asset.kind === "mailbox"
                  ? "h-[68px]"
                  : asset.kind === "sign"
                  ? "h-[88px]"
                  : asset.kind === "ant_hill"
                  ? "h-[54px]"
                  : asset.kind === "little_bird"
                  ? "h-11"
                  : "h-16"
              }`}
              draggable={false}
            />
            {isAdmin && asset.isReserved && (
              <span className="pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold text-amber-800 border border-amber-300">
                에디터 미리보기 전용
              </span>
            )}
            {isSelected && (
              <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] font-mono text-white shadow">
                x:{layout.offsetX} y:{layout.rootSinkPx} s:{layout.scale.toFixed(2)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
