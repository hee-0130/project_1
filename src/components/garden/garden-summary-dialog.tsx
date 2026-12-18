"use client";

import { Settings } from "lucide-react";
import type { HobbyFlower, LifeGoal, SubGoal } from "@/lib/types/garden";
import {
  FLOWER_STAGE_LABELS,
  getFlowerLabel,
  getFlowerStageByProgress,
} from "@/lib/garden/flowers";
import {
  ANIMAL_CATALOG,
  TREE_SPECIES_LABEL,
  TREE_STAGE_LABELS,
  getTreeStageByProgress,
  type TreeSpeciesKey,
} from "@/lib/garden/assets";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface GardenSummaryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lifeGoal: LifeGoal | null;
  subGoals: SubGoal[];
  hobbyFlowers: HobbyFlower[];
  unlockedCount: number;
  onOpenSettings: () => void;
}

export function GardenSummaryDialog({
  open,
  onOpenChange,
  lifeGoal,
  subGoals,
  hobbyFlowers,
  unlockedCount,
  onOpenSettings,
}: GardenSummaryDialogProps) {
  const treeProgress = lifeGoal?.progress ?? 0;
  const treeStage = getTreeStageByProgress(treeProgress);
  const speciesLabel =
    TREE_SPECIES_LABEL[
      (lifeGoal?.tree_species && lifeGoal.tree_species in TREE_SPECIES_LABEL
        ? lifeGoal.tree_species
        : "oak") as TreeSpeciesKey
    ];
  const totalMinutes =
    (lifeGoal?.logged_minutes ?? 0) +
    hobbyFlowers.reduce((s, f) => s + f.logged_minutes, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sketch-box sm:max-w-lg max-h-[86vh] overflow-y-auto bg-white text-zinc-900">
        <DialogHeader>
          <DialogTitle>화원 성장 한눈에 보기</DialogTitle>
          <DialogDescription className="text-zinc-600">
            인생 목표 나무, 세부 목표, 취미 꽃의 전체 성장 현황입니다.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5">
          {/* 1. 전체 화원 성장 요약 */}
          <div className="sketch-box-soft p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-zinc-900">
                전체 화원 성장 요약
              </span>
              <Badge variant="outline" className="border-zinc-800 text-[11px]">
                방문 친구 {unlockedCount} / {ANIMAL_CATALOG.length} 마리
              </Badge>
            </div>

            {lifeGoal ? (
              <>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-zinc-900">
                    {lifeGoal.title} ({speciesLabel} · {TREE_STAGE_LABELS[treeStage]})
                  </span>
                  <span className="font-bold text-zinc-900">{treeProgress}%</span>
                </div>
                <Progress value={treeProgress} className="h-2" />
                <p className="text-[11px] text-zinc-500">
                  총 누적 노력 시간: {(totalMinutes / 60).toFixed(1)}시간 (
                  {totalMinutes}분)
                </p>
              </>
            ) : (
              <div className="py-2 space-y-2 text-center">
                <p className="text-xs text-zinc-500">
                  아직 등록된 인생 목표가 없습니다.
                </p>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    onOpenSettings();
                  }}
                  className="bg-zinc-900 text-white hover:bg-zinc-800 rounded-xl text-xs gap-1"
                >
                  <Settings className="h-3.5 w-3.5" />
                  <span>목표 · 취미 설정</span>
                </Button>
              </div>
            )}
          </div>

          {/* 2. 세부 목표별 달성치 */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-zinc-900">
              세부 목표별 달성치 ({subGoals.length}/8)
            </h3>
            {subGoals.length === 0 ? (
              <p className="text-xs text-zinc-500">등록된 세부 목표가 없습니다.</p>
            ) : (
              <div className="space-y-2">
                {subGoals.map((g) => (
                  <div
                    key={g.id}
                    className="rounded-xl border border-zinc-300 bg-[#fbfaf7] p-2.5 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-zinc-900 truncate">
                        {g.title}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {g.is_completed && (
                          <Badge
                            variant="outline"
                            className="border-zinc-900 text-[10px]"
                          >
                            완료
                          </Badge>
                        )}
                        <span className="font-bold text-zinc-900">
                          {g.progress}%
                        </span>
                      </div>
                    </div>
                    <Progress value={g.progress} className="h-1.5" />
                    <p className="text-[10px] text-zinc-500">
                      {g.logged_minutes}분 / {g.target_hours}시간
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. 취미 꽃별 달성치 */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold text-zinc-900">
              취미 꽃별 달성치 ({hobbyFlowers.length})
            </h3>
            {hobbyFlowers.length === 0 ? (
              <p className="text-xs text-zinc-500">등록된 취미 꽃이 없습니다.</p>
            ) : (
              <div className="space-y-2">
                {hobbyFlowers.map((f) => {
                  const fStage = getFlowerStageByProgress(f.progress);
                  return (
                    <div
                      key={f.id}
                      className="rounded-xl border border-zinc-300 bg-[#fbfaf7] p-2.5 space-y-1 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-zinc-900 truncate">
                          {f.title} ({getFlowerLabel(f.flower_type)} ·{" "}
                          {FLOWER_STAGE_LABELS[fStage]})
                        </span>
                        <span className="font-bold text-zinc-900 shrink-0">
                          {f.progress}%
                        </span>
                      </div>
                      <Progress value={f.progress} className="h-1.5" />
                      <p className="text-[10px] text-zinc-500">
                        {f.logged_minutes}분 / {f.target_hours}시간
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
