"use client";

import { useMemo, useState } from "react";
import { History, Sprout, Trees, Flower2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { getTreeStageByProgress } from "@/lib/garden/assets";
import {
  computeProgressWithInvestment,
  FLOWER_INVESTMENT_CAP_PERCENT,
  TREE_INVESTMENT_CAP_PERCENT,
} from "@/lib/garden/investment-progress";
import type { ActivityLog, HobbyFlower, Ledger, LifeGoal, SubGoal } from "@/lib/types/garden";

interface GrowthLogDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lifeGoal?: LifeGoal | null;
  archivedGoals?: LifeGoal[];
  allSubGoals?: SubGoal[];
  lifeGoalTitle: string;
  lifeGoalTargetHours: number;
  hobbyFlowers: HobbyFlower[];
  activityLogs: ActivityLog[];
  ledgers: Ledger[];
}

type TimelineFilter = "all" | "tree" | "flower";

interface TimelineEntry {
  id: string;
  date: string;
  kind: "tree" | "flower";
  targetName: string;
  subGoalName?: string;
  minutes: number;
  amount: number;
  gardenDeltaPercent: number;
  note?: string | null;
  badge?: "심기 완료" | "나무 단계 상승" | "꽃 단계 상승";
}

function getFlowerStage(totalMinutes: number, targetHours: number): number {
  const pct = (totalMinutes / Math.max(1, targetHours * 60)) * 100;
  if (pct >= 100) return 3;
  if (pct >= 50) return 2;
  return 1;
}

export function GrowthLogDialog({
  open,
  onOpenChange,
  lifeGoal = null,
  archivedGoals = [],
  allSubGoals = [],
  lifeGoalTitle,
  lifeGoalTargetHours,
  hobbyFlowers,
  activityLogs,
  ledgers,
}: GrowthLogDialogProps) {
  const [filter, setFilter] = useState<TimelineFilter>("all");
  const [visibleCount, setVisibleCount] = useState(20);

  const timeline = useMemo(() => {
    const plantedFlowers = hobbyFlowers.filter(
      (f) => (f as HobbyFlower & { is_planted?: boolean }).is_planted !== false
    );
    const plantedFlowerMap = new Map(plantedFlowers.map((f) => [f.id, f]));

    const allGoalsMap = new Map<string, LifeGoal>();
    if (lifeGoal) allGoalsMap.set(lifeGoal.id, lifeGoal);
    for (const ag of archivedGoals) allGoalsMap.set(ag.id, ag);
    const subGoalMap = new Map(allSubGoals.map((sg) => [sg.id, sg]));

    const ledgerByActivityId = new Map<string, Ledger>();
    for (const l of ledgers) {
      const actId = (l as Ledger & { activity_log_id?: string | null })
        .activity_log_id;
      if (actId) {
        ledgerByActivityId.set(actId, l);
      }
    }

    // 오래된 순으로 누적 계산하여 단계 상승 배지 판별
    const sortedAsc = [...activityLogs].sort(
      (a, b) =>
        new Date(a.logged_at).getTime() - new Date(b.logged_at).getTime()
    );

    const treeMinutesMap = new Map<string, number>();
    const treeAmountMap = new Map<string, number>();
    const treeStageMap = new Map<string, number>();
    const flowerMinutesMap = new Map<string, number>();
    const flowerAmountMap = new Map<string, number>();
    const flowerStageMap = new Map<string, number>();

    const entries: TimelineEntry[] = [];

    for (const log of sortedAsc) {
      const linkedLedger = ledgerByActivityId.get(log.id);
      const amount = linkedLedger ? linkedLedger.amount : (log.detected_amount ?? 0);
      const minutes = log.minutes ?? 0;

      if (log.target_type === "sub_goal") {
        const sub = subGoalMap.get(log.target_id);
        const goal = sub ? allGoalsMap.get(sub.life_goal_id) : undefined;
        const isBeforeCurrentGoal =
          !goal &&
          lifeGoal?.created_at &&
          new Date(log.logged_at).getTime() < new Date(lifeGoal.created_at).getTime();

        const goalId = goal?.id ?? (isBeforeCurrentGoal ? "archived-unknown" : lifeGoal?.id ?? "current");
        const targetTitle = goal?.title ?? (isBeforeCurrentGoal ? "이전 나무 기록" : lifeGoalTitle || "인생 목표 나무");
        const targetHours = goal?.target_hours ?? lifeGoalTargetHours;

        const prevTreeMinutes = treeMinutesMap.get(goalId) ?? 0;
        const prevTreeAmount = treeAmountMap.get(goalId) ?? 0;
        const nextTreeMinutes = prevTreeMinutes + minutes;
        const nextTreeAmount = prevTreeAmount + amount;
        treeMinutesMap.set(goalId, nextTreeMinutes);
        treeAmountMap.set(goalId, nextTreeAmount);

        const prevRes = computeProgressWithInvestment({
          loggedMinutes: prevTreeMinutes,
          bonusAmount: prevTreeAmount,
          targetHours,
          capPercent: TREE_INVESTMENT_CAP_PERCENT,
        });
        const nextRes = computeProgressWithInvestment({
          loggedMinutes: nextTreeMinutes,
          bonusAmount: nextTreeAmount,
          targetHours,
          capPercent: TREE_INVESTMENT_CAP_PERCENT,
        });

        const prevTreeStage = treeStageMap.get(goalId) ?? 1;
        const nextStage = getTreeStageByProgress(nextRes.totalProgress);
        const rose = nextStage > prevTreeStage;
        treeStageMap.set(goalId, nextStage);

        entries.push({
          id: log.id,
          date: log.logged_at,
          kind: "tree",
          targetName: targetTitle,
          subGoalName: sub?.title,
          minutes,
          amount,
          gardenDeltaPercent: Math.max(0, nextRes.totalProgress - prevRes.totalProgress),
          note: log.note ?? linkedLedger?.memo,
          badge: rose ? "나무 단계 상승" : undefined,
        });
      } else if (log.target_type === "hobby" && log.target_id) {
        const flower = plantedFlowerMap.get(log.target_id);
        if (!flower) continue; // is_planted === false 제외

        const prevMin = flowerMinutesMap.get(flower.id) ?? 0;
        const prevAmt = flowerAmountMap.get(flower.id) ?? 0;
        const prevStage = flowerStageMap.get(flower.id) ?? 1;
        const nextMin = prevMin + minutes;
        const nextAmt = prevAmt + amount;
        const flowerTargetHours = flower.target_hours ?? 20;

        const prevRes = computeProgressWithInvestment({
          loggedMinutes: prevMin,
          bonusAmount: prevAmt,
          targetHours: flowerTargetHours,
          capPercent: FLOWER_INVESTMENT_CAP_PERCENT,
        });
        const nextRes = computeProgressWithInvestment({
          loggedMinutes: nextMin,
          bonusAmount: nextAmt,
          targetHours: flowerTargetHours,
          capPercent: FLOWER_INVESTMENT_CAP_PERCENT,
        });

        const nextStage = Math.min(3, Math.max(1, getTreeStageByProgress(nextRes.totalProgress)));
        flowerMinutesMap.set(flower.id, nextMin);
        flowerAmountMap.set(flower.id, nextAmt);
        flowerStageMap.set(flower.id, nextStage);

        entries.push({
          id: log.id,
          date: log.logged_at,
          kind: "flower",
          targetName: flower.title,
          minutes,
          amount,
          gardenDeltaPercent: Math.max(0, nextRes.totalProgress - prevRes.totalProgress),
          note: log.note ?? linkedLedger?.memo,
          badge: nextStage > prevStage ? "꽃 단계 상승" : undefined,
        });
      }
    }

    // 심기 완료 이력 추가 (planted flowers 중 created_at 기준)
    for (const flower of plantedFlowers) {
      if (flower.created_at) {
        entries.push({
          id: `plant-${flower.id}`,
          date: flower.created_at,
          kind: "flower",
          targetName: flower.title,
          minutes: 0,
          amount: 0,
          gardenDeltaPercent: 0,
          badge: "심기 완료",
        });
      }
    }

    return entries.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
    );
  }, [activityLogs, ledgers, hobbyFlowers, lifeGoalTitle, lifeGoalTargetHours]);

  const filtered = useMemo(() => {
    if (filter === "all") return timeline;
    return timeline.filter((item) => item.kind === filter);
  }, [timeline, filter]);

  const visibleItems = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sketch-box sm:max-w-lg max-h-[85vh] flex flex-col bg-[#fbfaf7] text-zinc-900">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-zinc-900">
            <History className="h-4 w-4" />
            <span>성장 로그</span>
          </DialogTitle>
        </DialogHeader>

        {/* 필터 */}
        <div className="flex items-center gap-1.5 pb-1">
          {(
            [
              { id: "all", label: "전체" },
              { id: "tree", label: "나무" },
              { id: "flower", label: "꽃" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setFilter(tab.id);
                setVisibleCount(20);
              }}
              className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer transition ${
                filter === tab.id
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
          <span className="ml-auto text-[11px] text-zinc-500">
            총 {filtered.length}건
          </span>
        </div>

        {/* 타임라인 목록 */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {visibleItems.length === 0 ? (
            <div className="sketch-box-soft p-6 text-center text-xs text-zinc-500">
              아직 기록된 성장 로그가 없습니다.
            </div>
          ) : (
            visibleItems.map((item) => (
              <div
                key={item.id}
                className="sketch-box-soft bg-white p-3 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-zinc-900 bg-[#fbfaf7]">
                    {item.badge === "심기 완료" ? (
                      <Sprout className="h-3.5 w-3.5 text-zinc-900" />
                    ) : item.kind === "tree" ? (
                      <Trees className="h-3.5 w-3.5 text-zinc-900" />
                    ) : (
                      <Flower2 className="h-3.5 w-3.5 text-zinc-900" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-zinc-900 truncate">
                        {item.targetName}
                      </span>
                      {item.subGoalName && (
                        <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-medium text-zinc-700">
                          {item.subGoalName}
                        </span>
                      )}
                      {item.badge && (
                        <span className="rounded-full border border-zinc-900 bg-[#fbfaf7] px-2 py-0.5 text-[10px] font-semibold text-zinc-900">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    {item.note && (
                      <p className="text-[11px] text-zinc-600 mt-0.5 truncate">
                        {item.note}
                      </p>
                    )}
                    <p className="text-[10px] text-zinc-400 mt-0.5">
                      {new Date(item.date).toLocaleString("ko-KR", {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>

                {item.badge !== "심기 완료" && (
                  <div className="shrink-0 text-right text-[11px] font-medium text-zinc-800">
                    {item.minutes > 0 && <div>+{item.minutes}분</div>}
                    {item.amount > 0 && (
                      <div className="text-zinc-500">
                        {item.amount.toLocaleString()}원
                      </div>
                    )}
                    {item.gardenDeltaPercent > 0 && (
                      <div className="text-[10px] font-semibold text-emerald-700">
                        전체 화원 +{item.gardenDeltaPercent}%
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))
          )}

          {hasMore && (
            <div className="pt-2 text-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setVisibleCount((c) => c + 20)}
                className="border-zinc-900 text-zinc-900 rounded-full text-xs"
              >
                더 보기 ({filtered.length - visibleCount}건 남음)
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
