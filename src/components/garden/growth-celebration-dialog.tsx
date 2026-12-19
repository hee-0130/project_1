"use client";

import { Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { GardenAssetImage } from "@/components/garden/garden-asset-image";
import { FlowerAssetImage } from "@/components/garden/flower-asset-image";
import {
  TREE_STAGE_LABELS,
  getTreeImagePath,
  type TreeSpeciesKey,
} from "@/lib/garden/assets";
import { getFlowerImagePath } from "@/lib/garden/flowers";
import type { GrowthStage } from "@/lib/types/garden";

export interface GrowthCelebrationItem {
  id: string;
  kind: "tree" | "flower";
  title: string;
  prevStage: number;
  nextStage: number;
  totalMinutes: number;
  totalAmount: number;
  treeSpecies?: TreeSpeciesKey | string;
  flowerType?: string;
  flowerProgress?: number;
}

interface GrowthCelebrationDialogProps {
  item: GrowthCelebrationItem | null;
  remainingCount: number;
  onConfirm: () => void;
  onOpenGrowthLog: () => void;
}

const FLOWER_STAGE_NAMES: Record<number, string> = {
  1: "Sprout",
  2: "Bud",
  3: "Full bloom",
};

export function GrowthCelebrationDialog({
  item,
  remainingCount,
  onConfirm,
  onOpenGrowthLog,
}: GrowthCelebrationDialogProps) {
  if (!item) return null;

  const totalHours = Math.round((item.totalMinutes / 60) * 10) / 10;
  const stageTransitionText =
    item.kind === "tree"
      ? `${item.prevStage}단계 → ${item.nextStage}단계 (${
          TREE_STAGE_LABELS[item.nextStage as GrowthStage] ?? ""
        })`
      : `${FLOWER_STAGE_NAMES[item.prevStage] ?? `${item.prevStage}단계`} → ${
          FLOWER_STAGE_NAMES[item.nextStage] ?? `${item.nextStage}단계`
        }`;

  return (
    <Dialog open={Boolean(item)} onOpenChange={(open) => !open && onConfirm()}>
      <DialogContent className="sketch-box z-[95] sm:max-w-md bg-[#fbfaf7] text-zinc-900 border-2 border-zinc-900">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-center gap-1.5 text-base font-bold text-zinc-900">
            <Sparkles className="h-4 w-4" />
            <span>
              {item.kind === "tree"
                ? "나무가 한 단계 자랐어요!"
                : "취미 꽃이 한 단계 피어났어요!"}
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* 스프링 노트 엽서 카드 */}
        <div className="boil-frame rounded-xl bg-white p-5 text-center space-y-3">
          <div className="mx-auto flex h-36 w-36 items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-[#fbfaf7] p-2">
            {item.kind === "tree" ? (
              <GardenAssetImage
                src={getTreeImagePath(
                  item.treeSpecies ?? "oak",
                  item.nextStage * 20
                )}
                alt={`${item.title} ${item.nextStage}단계`}
                className="max-h-28 w-auto object-contain"
                fallbackLabel={`${item.nextStage}단계 나무`}
              />
            ) : (
              <FlowerAssetImage
                src={getFlowerImagePath(
                  item.flowerType ?? "sunflower",
                  item.flowerProgress ?? (item.nextStage === 3 ? 100 : item.nextStage === 2 ? 50 : 0)
                )}
                alt={`${item.title} ${item.nextStage}단계`}
                className="max-h-28 w-auto object-contain"
              />
            )}
          </div>

          <div className="space-y-1">
            <span className="inline-block rounded-full border border-zinc-900 bg-[#fbfaf7] px-3 py-0.5 text-xs font-semibold text-zinc-900">
              {stageTransitionText}
            </span>
            <h3 className="text-lg font-bold text-zinc-900 pt-1">
              {item.title}
            </h3>
            <p className="text-xs text-zinc-600">
              누적 {totalHours}시간 ({item.totalMinutes.toLocaleString()}분) ·{" "}
              {item.totalAmount.toLocaleString()}원
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={onOpenGrowthLog}
            className="border-zinc-900 text-zinc-900 hover:bg-zinc-100 rounded-full text-xs"
          >
            성장 로그 보기
          </Button>
          <Button
            type="button"
            onClick={onConfirm}
            className="bg-zinc-900 text-white hover:bg-zinc-800 rounded-full text-xs"
          >
            {remainingCount > 0 ? `확인 (다음 ${remainingCount}건)` : "확인"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
