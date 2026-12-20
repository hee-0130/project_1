"use client";

import { useState } from "react";
import { Check, Settings } from "lucide-react";
import {
  FLOWER_STAGE_LABELS,
  getFlowerStageByProgress,
} from "@/lib/garden/flowers";
import {
  computeProgressWithInvestment,
  FLOWER_INVESTMENT_CAP_PERCENT,
  TREE_INVESTMENT_CAP_PERCENT,
} from "@/lib/garden/investment-progress";
import type {
  ActivityTargetType,
  HobbyFlower,
  LifeGoal,
  SubGoal,
} from "@/lib/types/garden";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const MINUTE_PRESETS = [15, 30, 60, 90];

function detectAmountFromNote(note: string): number | null {
  const manMatch = note.match(/(\d+(?:\.\d+)?)\s*만\s*원?/);
  if (manMatch) {
    const num = Number(manMatch[1]) * 10000;
    if (Number.isFinite(num) && num > 0) return Math.round(num);
  }
  const wonMatch = note.match(/(\d{1,3}(?:,\d{3})+|\d+)\s*원/);
  if (!wonMatch) return null;
  const num = Number(wonMatch[1].replace(/,/g, ""));
  return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
}

interface WaterActivityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  lifeGoal: LifeGoal | null;
  subGoals: SubGoal[];
  hobbyFlowers: HobbyFlower[];
  onOpenSettings: () => void;
  onSaved: (info?: {
    targetType: "tree" | "flower";
    flowerId?: string;
    flowerName?: string;
  }) => void;
}

export function WaterActivityDialog({
  open,
  onOpenChange,
  subGoals,
  hobbyFlowers,
  onOpenSettings,
  onSaved,
}: WaterActivityDialogProps) {
  const hasAnyTarget = subGoals.length > 0 || hobbyFlowers.length > 0;
  const defaultType: ActivityTargetType =
    subGoals.length > 0 ? "sub_goal" : "hobby";
  const defaultId =
    subGoals.length > 0 ? subGoals[0].id : hobbyFlowers[0]?.id ?? "";

  const [targetType, setTargetType] = useState<ActivityTargetType>(defaultType);
  const [targetId, setTargetId] = useState(defaultId);
  const [minutes, setMinutes] = useState("");
  const [investAmount, setInvestAmount] = useState("");
  const [note, setNote] = useState("");
  const [autoLedger, setAutoLedger] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const options = targetType === "sub_goal" ? subGoals : hobbyFlowers;
  const selectedItem = options.find((item) => item.id === targetId);
  const noteDetectedAmount = detectAmountFromNote(note);
  const manualAmount = Number(investAmount);
  const effectiveAmount =
    Number.isFinite(manualAmount) && manualAmount > 0
      ? Math.round(manualAmount)
      : noteDetectedAmount;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const mins = minutes.trim() === "" ? 0 : Math.max(0, Math.round(Number(minutes) || 0));
    const amt = effectiveAmount ?? 0;

    if (!targetId) {
      setError("기록할 세부 목표 또는 취미 꽃을 먼저 등록해 주세요.");
      return;
    }
    if (mins <= 0 && amt <= 0) {
      setError("투자 시간 또는 투자 금액 중 하나 이상을 입력해 주세요.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/activities/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_type: targetType,
          target_id: targetId,
          minutes: mins,
          note: note.trim(),
          amount: amt,
          auto_ledger: autoLedger,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "기록 저장에 실패했습니다.");
        setSaving(false);
        return;
      }

      const matchedFlower =
        targetType === "hobby"
          ? hobbyFlowers.find((f) => f.id === targetId)
          : undefined;

      setSaving(false);
      onOpenChange(false);
      onSaved({
        targetType: targetType === "hobby" ? "flower" : "tree",
        flowerId: matchedFlower?.id,
        flowerName: matchedFlower?.title,
      });
    } catch {
      setError("네트워크 오류가 발생했습니다.");
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sketch-box sm:max-w-md bg-white text-zinc-900">
        <DialogHeader>
          <DialogTitle>목표 기록하고 물주기</DialogTitle>
          <DialogDescription className="text-zinc-600">
            세부 목표나 취미에 투자한 시간 또는 금액을 기록하면 화원이 자라납니다.
          </DialogDescription>
        </DialogHeader>

        {!hasAnyTarget ? (
          <div className="sketch-box-soft p-5 text-center space-y-3">
            <p className="text-xs text-zinc-700">
              아직 등록된 세부 목표나 취미 꽃이 없습니다. 먼저 목표·취미 설정에서
              항목을 추가해 주세요.
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onOpenSettings();
              }}
              className="bg-zinc-900 text-white hover:bg-zinc-800 rounded-xl gap-1.5 text-xs"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>목표 · 취미 설정 열기</span>
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>대상 구분</Label>
                <Select
                  value={targetType}
                  onValueChange={(v) => {
                    if (!v) return;
                    const next = v as ActivityTargetType;
                    setTargetType(next);
                    setTargetId(
                      next === "sub_goal"
                        ? subGoals[0]?.id ?? ""
                        : hobbyFlowers[0]?.id ?? ""
                    );
                  }}
                >
                  <SelectTrigger className="border-zinc-800 rounded-xl bg-[#fbfaf7]">
                    <SelectValue>
                      {targetType === "sub_goal" ? "세부 목표" : "취미 꽃"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sub_goal">세부 목표</SelectItem>
                    <SelectItem value="hobby">취미 꽃</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="water-minutes">투자 시간 (분, 선택)</Label>
                <Input
                  id="water-minutes"
                  type="number"
                  min={0}
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value)}
                  placeholder="0"
                  className="border-zinc-800 rounded-xl bg-[#fbfaf7]"
                />
              </div>
            </div>

            {/* 빠른 시간 프리셋 */}
            <div className="flex flex-wrap gap-1.5">
              {MINUTE_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() =>
                    setMinutes(String((Number(minutes) || 0) + preset))
                  }
                  className="rounded-full border border-zinc-300 bg-[#fbfaf7] px-2.5 py-1 text-[11px] text-zinc-700 hover:border-zinc-800 cursor-pointer"
                >
                  +{preset}분
                </button>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Label>항목 선택</Label>
                {selectedItem && (() => {
                  const breakdown = computeProgressWithInvestment({
                    loggedMinutes: selectedItem.logged_minutes,
                    bonusAmount: selectedItem.bonus_amount,
                    targetHours: selectedItem.target_hours,
                    capPercent:
                      targetType === "hobby"
                        ? FLOWER_INVESTMENT_CAP_PERCENT
                        : TREE_INVESTMENT_CAP_PERCENT,
                  });
                  return (
                    <span className="text-[11px] text-zinc-500">
                      {targetType === "hobby"
                        ? `${FLOWER_STAGE_LABELS[getFlowerStageByProgress(selectedItem.progress)]} · `
                        : ""}
                      달성률 {selectedItem.progress}%
                      {breakdown.investmentProgress > 0 && (
                        <span className="font-semibold text-emerald-700">
                          {" "}
                          (시간 {breakdown.timeProgress}% + 투자 +{breakdown.investmentProgress}%)
                        </span>
                      )}
                      {" · "}
                      {selectedItem.logged_minutes}분 / {selectedItem.target_hours}시간
                      {(selectedItem.bonus_amount ?? 0) > 0 && (
                        <> · 투자 {(selectedItem.bonus_amount ?? 0).toLocaleString("ko-KR")}원</>
                      )}
                    </span>
                  );
                })()}
              </div>
              <Select
                value={targetId}
                onValueChange={(v) => {
                  if (v) setTargetId(v);
                }}
              >
                <SelectTrigger className="border-zinc-800 rounded-xl bg-[#fbfaf7]">
                  <SelectValue placeholder="항목을 선택하세요">
                    {selectedItem?.title ?? "항목을 선택하세요"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {options.length === 0 ? (
                    <SelectItem value="__none" disabled>
                      등록된 항목이 없습니다
                    </SelectItem>
                  ) : (
                    options.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.title} ({item.progress}%)
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="water-amount">투자 금액 (원, 선택)</Label>
              <Input
                id="water-amount"
                type="number"
                min={0}
                value={investAmount}
                onChange={(e) => setInvestAmount(e.target.value)}
                placeholder={
                  noteDetectedAmount
                    ? `메모에서 ${noteDetectedAmount.toLocaleString("ko-KR")}원 감지됨`
                    : "예: 18000"
                }
                className="border-zinc-800 rounded-xl bg-[#fbfaf7]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="water-note">활동 메모</Label>
              <Textarea
                id="water-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="예: 1장 학습 완료, 교재 18,000원 구매"
                rows={3}
                className="border-zinc-800 rounded-xl bg-[#fbfaf7]"
              />
              {effectiveAmount !== null && effectiveAmount > 0 && (
                <div className="flex items-center justify-between rounded-xl border border-zinc-300 bg-[#fbfaf7] px-3 py-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setAutoLedger(!autoLedger)}
                    className="flex items-center gap-1.5 text-zinc-800 cursor-pointer"
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border border-zinc-900 ${
                        autoLedger ? "bg-zinc-900 text-white" : "bg-white text-transparent"
                      }`}
                    >
                      <Check className="h-3 w-3" />
                    </span>
                    <span>개미굴 가계부에 자동 기록</span>
                  </button>
                  <Badge variant="outline" className="border-zinc-400 text-[10px]">
                    {effectiveAmount.toLocaleString("ko-KR")}원
                  </Badge>
                </div>
              )}
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <p className="text-[11px] text-zinc-500">
              10,000원 = 30분 환산 · 나무 최대 {TREE_INVESTMENT_CAP_PERCENT}%, 꽃 최대 {FLOWER_INVESTMENT_CAP_PERCENT}%
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="border-zinc-400 rounded-xl"
              >
                취소
              </Button>
              <Button
                type="submit"
                disabled={saving || !targetId}
                className="bg-zinc-900 text-white hover:bg-zinc-800 rounded-xl"
              >
                {saving ? "물주는 중..." : "기록하고 물주기"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
