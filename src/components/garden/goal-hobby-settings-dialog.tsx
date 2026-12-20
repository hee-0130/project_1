"use client";

import { useRef, useState } from "react";
import { Check, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { HobbyFlower, LifeGoal, SubGoal } from "@/lib/types/garden";
import {
  TREE_SPECIES_LABEL,
  getTreeStageByProgress,
  type TreeSpeciesKey,
} from "@/lib/garden/assets";
import {
  FLOWER_SPECIES_LABEL,
  type FlowerSpeciesKey,
} from "@/lib/garden/flowers";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const FLOWER_OPTIONS = (
  Object.keys(FLOWER_SPECIES_LABEL) as FlowerSpeciesKey[]
).map((key) => ({ value: key, label: FLOWER_SPECIES_LABEL[key] }));

const GARDEN_SLOTS = [
  { id: "slot-1", label: "왼쪽 뒤" },
  { id: "slot-2", label: "왼쪽 앞" },
  { id: "slot-3", label: "오른쪽 뒤" },
  { id: "slot-4", label: "오른쪽 앞" },
];

interface DraftStep {
  id: string;
  dbId?: string;
  included: boolean;
  title: string;
  estimated_hours: number;
  rationale: string;
}

interface GoalHobbySettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  lifeGoal: LifeGoal | null;
  subGoals: SubGoal[];
  hobbyFlowers: HobbyFlower[];
  onSaved: () => void;
  onFlowerPlanted?: (info: { title: string; flowerType: string }) => void;
  onOpenArchiveAndPlant?: () => void;
}

export function GoalHobbySettingsDialog({
  open,
  onOpenChange,
  userId,
  lifeGoal,
  subGoals,
  hobbyFlowers,
  onSaved,
  onFlowerPlanted,
  onOpenArchiveAndPlant,
}: GoalHobbySettingsDialogProps) {
  const supabase = createClient();

  // 인생 목표 상태
  const [title, setTitle] = useState(lifeGoal?.title ?? "");
  const [treeSpecies, setTreeSpecies] = useState(lifeGoal?.tree_species ?? "oak");
  const [targetHours, setTargetHours] = useState(
    String(lifeGoal?.target_hours ?? 100)
  );
  const [steps, setSteps] = useState<DraftStep[]>(() =>
    subGoals.map((g) => ({
      id: g.id,
      dbId: g.id,
      included: true,
      title: g.title,
      estimated_hours: g.target_hours,
      rationale: "",
    }))
  );
  const [newStepTitle, setNewStepTitle] = useState("");
  const [newStepHours, setNewStepHours] = useState("10");

  // AI 분석 상태
  const [analyzing, setAnalyzing] = useState(false);
  const [confirmDeleteSub, setConfirmDeleteSub] = useState<{
    id: string;
    dbId: string;
    title: string;
  } | null>(null);
  const [deletingSub, setDeletingSub] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [isFallback, setIsFallback] = useState(false);
  const [savingGoal, setSavingGoal] = useState(false);
  const [goalError, setGoalError] = useState<string | null>(null);

  // 취미 꽃 상태
  const [flowerTitle, setFlowerTitle] = useState("");
  const [flowerType, setFlowerType] = useState("daisy");
  const [flowerSlot, setFlowerSlot] = useState("slot-1");
  const [flowerSlotX, setFlowerSlotX] = useState<number>(24);
  const [flowerHours, setFlowerHours] = useState("20");
  const [editingFlowerId, setEditingFlowerId] = useState<string | null>(null);
  const [editFlowerTitle, setEditFlowerTitle] = useState("");
  const [editFlowerType, setEditFlowerType] = useState("daisy");
  const [editFlowerHours, setEditFlowerHours] = useState("20");
  const [savingFlowerEdit, setSavingFlowerEdit] = useState(false);
  const [savingFlower, setSavingFlower] = useState(false);
  const [flowerError, setFlowerError] = useState<string | null>(null);
  const slotDragRef = useRef<{ startX: number; origX: number } | null>(null);

  function clampModalSlotX(candidate: number): number {
    let x = Math.max(2, Math.min(98, candidate));
    if (x > 33 && x < 57) {
      x = x < 45 ? 33 : 57;
    }
    return Number(x.toFixed(1));
  }

  const occupiedSlots = new Set(hobbyFlowers.map((f) => f.garden_slot));

  async function handleAnalyze() {
    if (!title.trim()) {
      setGoalError("인생 목표 제목을 먼저 입력해 주세요.");
      return;
    }
    setAnalyzing(true);
    setGoalError(null);

    try {
      const res = await fetch("/api/goals/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          tree_species: treeSpecies,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setGoalError(data.error ?? "AI 분석에 실패했습니다.");
        return;
      }

      setIsFallback(Boolean(data.fallback));
      setAiSummary(data.analysis_summary ?? null);
      if (data.recommended_total_hours) {
        setTargetHours(String(data.recommended_total_hours));
      }
      if (data.recommended_tree_species && !lifeGoal) {
        setTreeSpecies(data.recommended_tree_species);
      }

      const recommended: DraftStep[] = (data.recommended_sub_goals ?? [])
        .slice(0, 8)
        .map(
          (
            item: { title: string; estimated_hours: number; rationale?: string },
            idx: number
          ) => ({
            id: `ai-${idx}-${Date.now()}`,
            included: true,
            title: item.title,
            estimated_hours: Math.max(1, Math.round(item.estimated_hours)),
            rationale: item.rationale ?? "",
          })
        );
      setSteps(recommended);
    } catch {
      setGoalError("AI 분석 요청 중 오류가 발생했습니다.");
    } finally {
      setAnalyzing(false);
    }
  }

  function handleAddManualStep() {
    if (!newStepTitle.trim()) return;
    const hours = Math.max(1, Number(newStepHours) || 5);
    setSteps((prev) => [
      ...prev,
      {
        id: `manual-${Date.now()}`,
        included: true,
        title: newStepTitle.trim(),
        estimated_hours: hours,
        rationale: "직접 추가한 세부 목표",
      },
    ]);
    setNewStepTitle("");
    setNewStepHours("10");
    setGoalError(null);
  }

  async function handleSaveGoal(e: React.FormEvent) {
    e.preventDefault();
    const hours = Number(targetHours);
    if (!title.trim()) {
      setGoalError("인생 목표 제목을 입력해 주세요.");
      return;
    }
    if (!Number.isFinite(hours) || hours <= 0) {
      setGoalError("목표 시간은 1시간 이상이어야 합니다.");
      return;
    }

    setSavingGoal(true);
    setGoalError(null);

    let goalId = lifeGoal?.id ?? null;

    if (lifeGoal) {
      const nextProgress = Math.min(
        100,
        Math.round((lifeGoal.logged_minutes / (hours * 60)) * 100)
      );
      const { error: updateErr } = await supabase
        .from("life_goals")
        .update({
          title: title.trim(),
          tree_species: treeSpecies,
          target_hours: Math.round(hours),
          progress: nextProgress,
          growth_stage: getTreeStageByProgress(nextProgress),
        })
        .eq("id", lifeGoal.id)
        .eq("user_id", userId);

      if (updateErr) {
        setGoalError("인생 목표 수정에 실패했습니다.");
        setSavingGoal(false);
        return;
      }
    } else {
      const { data: inserted, error: insertErr } = await supabase
        .from("life_goals")
        .insert({
          user_id: userId,
          title: title.trim(),
          tree_species: treeSpecies,
          target_hours: Math.round(hours),
        })
        .select("id")
        .single();

      if (insertErr || !inserted) {
        setGoalError("인생 목표 저장에 실패했습니다.");
        setSavingGoal(false);
        return;
      }
      goalId = inserted.id;
    }

    // 선택된 세부 목표 저장 (최대 8개)
    if (goalId) {
      const activeSteps = steps
        .filter((s) => s.included && s.title.trim())
        .slice(0, 8);

      await supabase
        .from("sub_goals")
        .delete()
        .eq("life_goal_id", goalId)
        .eq("user_id", userId);

      const rowsToInsert =
        activeSteps.length > 0
          ? activeSteps.map((s, idx) => ({
              user_id: userId,
              life_goal_id: goalId!,
              title: s.title.trim(),
              target_hours: Math.max(1, Math.round(s.estimated_hours)),
              branch_slot: idx + 1,
            }))
          : [
              {
                user_id: userId,
                life_goal_id: goalId!,
                title: title.trim(),
                target_hours: Math.max(1, Math.round(hours)),
                branch_slot: 1,
              },
            ];

      await supabase.from("sub_goals").insert(rowsToInsert);
    }

    setSavingGoal(false);
    onOpenChange(false);
    onSaved();
  }

  async function handleAddFlower(e: React.FormEvent) {
    e.preventDefault();
    if (!flowerTitle.trim()) {
      setFlowerError("취미 이름을 입력해 주세요.");
      return;
    }

    setSavingFlower(true);
    setFlowerError(null);

    const uniqueSlot = `slot-${Date.now()}`;
    const { error: insertErr } = await supabase.from("hobby_flowers").insert({
      user_id: userId,
      title: flowerTitle.trim(),
      flower_type: flowerType,
      garden_slot: uniqueSlot,
      slot_x: flowerSlotX,
      is_planted: true,
      planted_at: new Date().toISOString(),
      target_hours: Math.max(1, Number(flowerHours) || 20),
    });

    setSavingFlower(false);
    if (insertErr) {
      setFlowerError(`취미 꽃 등록에 실패했습니다. (${insertErr.message})`);
      return;
    }

    const plantedTitle = flowerTitle.trim();
    const plantedType = flowerType;
    setFlowerTitle("");
    onSaved();
    onOpenChange(false);
    onFlowerPlanted?.({ title: plantedTitle, flowerType: plantedType });
  }

  async function handleUpdateFlower(flower: HobbyFlower) {
    const trimmed = editFlowerTitle.trim();
    if (!trimmed) {
      setFlowerError("취미 이름을 입력해 주세요.");
      return;
    }
    const parsedHours = Math.max(1, Number(editFlowerHours) || 20);
    const nextProgress = Math.min(
      100,
      Math.round((flower.logged_minutes / (parsedHours * 60)) * 100)
    );
    setSavingFlowerEdit(true);
    setFlowerError(null);
    const { error: updateErr } = await supabase
      .from("hobby_flowers")
      .update({
        title: trimmed,
        flower_type: editFlowerType,
        target_hours: parsedHours,
        progress: nextProgress,
      })
      .eq("id", flower.id);
    setSavingFlowerEdit(false);
    if (updateErr) {
      setFlowerError(updateErr.message);
      return;
    }
    setEditingFlowerId(null);
    onSaved();
  }

  async function handleDeleteFlower(flowerId: string) {
    await supabase
      .from("hobby_flowers")
      .delete()
      .eq("id", flowerId)
      .eq("user_id", userId);
    onSaved();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sketch-box sm:max-w-xl max-h-[88vh] overflow-y-auto bg-white text-zinc-900">
        <DialogHeader>
          <DialogTitle>목표 · 취미 설정</DialogTitle>
          <DialogDescription className="text-zinc-600">
            인생 목표 나무와 세부 목표, 취미 꽃 화단을 자유롭게 구성하세요.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="goal" className="w-full">
          <TabsList className="grid w-full grid-cols-2 bg-zinc-100 p-1 rounded-xl border border-zinc-300">
            <TabsTrigger value="goal" className="rounded-lg text-xs">
              인생 목표 & AI 추천
            </TabsTrigger>
            <TabsTrigger value="hobby" className="rounded-lg text-xs">
              취미 꽃 화단 ({hobbyFlowers.length})
            </TabsTrigger>
          </TabsList>

          {/* 탭 1: 인생 목표 & AI 추천 */}
          <TabsContent value="goal" className="mt-4">
            {lifeGoal && lifeGoal.progress >= 100 && onOpenArchiveAndPlant && (
              <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-[#8ba866] bg-[#eef5e3] px-3.5 py-2.5 text-xs text-[#2d4018]">
                <span>현재 인생 목표 나무가 100% 만개했어요!</span>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onOpenChange(false);
                    onOpenArchiveAndPlant();
                  }}
                  className="h-7 shrink-0 rounded-full bg-[#4d6b2a] px-3 text-xs text-white hover:bg-[#3f5821]"
                >
                  만개 나무 보관하고 새 나무 심기
                </Button>
              </div>
            )}
            <form onSubmit={handleSaveGoal} className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="settings-goal-title">인생 목표 제목</Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAnalyze}
                    disabled={analyzing}
                    className="h-7 rounded-full border-zinc-900 bg-[#fbfaf7] text-xs gap-1"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>{analyzing ? "분석 중..." : "AI 목표 분석하기"}</span>
                  </Button>
                </div>
                <Input
                  id="settings-goal-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="예: 취업하기, 나만의 집 짓기"
                  required
                  className="border-zinc-800 rounded-xl bg-[#fbfaf7]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label>나무 품종</Label>
                  <Select
                    value={treeSpecies}
                    onValueChange={(v) => {
                      if (v) setTreeSpecies(v);
                    }}
                  >
                    <SelectTrigger className="border-zinc-800 rounded-xl bg-[#fbfaf7]">
                      <SelectValue>
                        {TREE_SPECIES_LABEL[treeSpecies as TreeSpeciesKey] ?? treeSpecies}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(TREE_SPECIES_LABEL) as TreeSpeciesKey[]).map(
                        (key) => (
                          <SelectItem key={key} value={key}>
                            {TREE_SPECIES_LABEL[key]}
                          </SelectItem>
                        )
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="settings-goal-hours">목표 시간 (시간)</Label>
                  <Input
                    id="settings-goal-hours"
                    type="number"
                    min={1}
                    value={targetHours}
                    onChange={(e) => setTargetHours(e.target.value)}
                    required
                    className="border-zinc-800 rounded-xl bg-[#fbfaf7]"
                  />
                </div>
              </div>

              {aiSummary && (
                <div className="sketch-box-soft p-3 text-xs text-zinc-700 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-zinc-900">AI 참고 초안</span>
                    {isFallback && (
                      <Badge variant="outline" className="border-zinc-400 text-[10px]">
                        기본 추천 폴백
                      </Badge>
                    )}
                  </div>
                  <p>{aiSummary}</p>
                </div>
              )}

              {/* 세부 목표 목록 */}
              <div className="space-y-2">
                <Label className="text-xs">
                  세부 목표 ({steps.filter((s) => s.included).length}개)
                </Label>

                <div className="flex items-center gap-2">
                  <Input
                    value={newStepTitle}
                    onChange={(e) => setNewStepTitle(e.target.value)}
                    placeholder="직접 세부 목표 추가..."
                    className="h-8 text-xs border-zinc-800 bg-[#fbfaf7] flex-1"
                  />
                  <Input
                    type="number"
                    min={1}
                    value={newStepHours}
                    onChange={(e) => setNewStepHours(e.target.value)}
                    className="h-8 w-16 text-xs border-zinc-800 bg-[#fbfaf7]"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleAddManualStep}
                    disabled={steps.length >= 8}
                    className="h-8 border-zinc-800 rounded-lg text-xs gap-1"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>추가</span>
                  </Button>
                </div>

                {steps.length > 0 && (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {steps.map((step) => (
                      <div
                        key={step.id}
                        className="rounded-xl border border-zinc-300 bg-[#fbfaf7] p-2 space-y-1"
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setSteps((prev) =>
                                prev.map((s) =>
                                  s.id === step.id
                                    ? { ...s, included: !s.included }
                                    : s
                                )
                              )
                            }
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border border-zinc-900 cursor-pointer ${
                              step.included
                                ? "bg-zinc-900 text-white"
                                : "bg-white text-transparent"
                            }`}
                          >
                            <Check className="h-3 w-3" />
                          </button>
                          <Input
                            value={step.title}
                            onChange={(e) =>
                              setSteps((prev) =>
                                prev.map((s) =>
                                  s.id === step.id
                                    ? { ...s, title: e.target.value }
                                    : s
                                )
                              )
                            }
                            className="h-7 text-xs border-zinc-300 bg-white flex-1"
                          />
                          <Input
                            type="number"
                            min={1}
                            value={step.estimated_hours}
                            onChange={(e) =>
                              setSteps((prev) =>
                                prev.map((s) =>
                                  s.id === step.id
                                    ? {
                                        ...s,
                                        estimated_hours: Math.max(
                                          1,
                                          Number(e.target.value) || 1
                                        ),
                                      }
                                    : s
                                )
                              )
                            }
                            className="h-7 w-16 text-xs border-zinc-300 bg-white"
                          />
                          <span className="text-[11px] text-zinc-500">h</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (step.dbId) {
                                setConfirmDeleteSub({
                                  id: step.id,
                                  dbId: step.dbId,
                                  title: step.title,
                                });
                              } else {
                                setSteps((prev) =>
                                  prev.filter((s) => s.id !== step.id)
                                );
                              }
                            }}
                            className="text-zinc-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        {step.rationale && (
                          <p className="text-[10px] text-zinc-500 pl-6">
                            {step.rationale}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {goalError && <p className="text-xs text-red-600">{goalError}</p>}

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
                  disabled={savingGoal}
                  className="bg-zinc-900 text-white hover:bg-zinc-800 rounded-xl"
                >
                  {savingGoal ? "저장 중..." : "저장하고 화원에 반영"}
                </Button>
              </div>
            </form>
          </TabsContent>

          {/* 탭 2: 취미 꽃 화단 */}
          <TabsContent value="hobby" className="mt-4 space-y-4">
            <form onSubmit={handleAddFlower} className="sketch-box-soft p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <Input
                  value={flowerTitle}
                  onChange={(e) => setFlowerTitle(e.target.value)}
                  placeholder="취미 이름 (예: 어반 스케치)"
                  className="sm:col-span-2 h-8 text-xs border-zinc-800 bg-white"
                />
                <Input
                  type="number"
                  min={1}
                  value={flowerHours}
                  onChange={(e) => setFlowerHours(e.target.value)}
                  placeholder="목표 시간(h)"
                  className="h-8 text-xs border-zinc-800 bg-white"
                />
              </div>

              <div className="space-y-2">
                <Select
                  value={flowerType}
                  onValueChange={(v) => {
                    if (v) setFlowerType(v);
                  }}
                >
                  <SelectTrigger className="h-8 text-xs border-zinc-800 bg-white">
                    <SelectValue>
                      {FLOWER_OPTIONS.find((f) => f.value === flowerType)?.label ?? flowerType}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {FLOWER_OPTIONS.map((f) => (
                      <SelectItem key={f.value} value={f.value}>
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                {/* 화원 지면선 좌우 드래그 위치 선택기 */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] text-zinc-600">
                    <span>심을 위치 (좌우 드래그로 선택)</span>
                    <span className="font-mono">{flowerSlotX.toFixed(0)}%</span>
                  </div>
                  <div
                    className="relative h-16 w-full rounded-lg border border-zinc-300 bg-[#fbfaf7] overflow-hidden select-none cursor-pointer"
                    onClick={(e) => {
                      const rect = e.currentTarget.getBoundingClientRect();
                      const pct = ((e.clientX - rect.left) / rect.width) * 100;
                      setFlowerSlotX(clampModalSlotX(pct));
                    }}
                  >
                    <div className="absolute inset-x-0 bottom-3 border-t border-zinc-400" />
                    <div
                      style={{ left: "33%", width: "24%" }}
                      className="absolute inset-y-0 bg-zinc-200/50 border-x border-dashed border-zinc-300 flex items-center justify-center text-[9px] text-zinc-400 pointer-events-none"
                    >
                      나무·팻말
                    </div>
                    {hobbyFlowers.map((f, idx) => {
                      const x =
                        typeof f.slot_x === "number"
                          ? f.slot_x
                          : idx % 2 === 0
                          ? 24
                          : 72;
                      return (
                        <div
                          key={f.id}
                          style={{ left: `${x}%` }}
                          className="absolute bottom-3 -translate-x-1/2 h-6 w-3 rounded-t-full bg-zinc-300/80 pointer-events-none"
                          title={f.title}
                        />
                      );
                    })}
                    <div
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.currentTarget.setPointerCapture(e.pointerId);
                        slotDragRef.current = { startX: e.clientX, origX: flowerSlotX };
                      }}
                      onPointerMove={(e) => {
                        if (!slotDragRef.current) return;
                        const parent = e.currentTarget.parentElement;
                        const w = parent?.clientWidth || 400;
                        const dxPct = ((e.clientX - slotDragRef.current.startX) / w) * 100;
                        setFlowerSlotX(clampModalSlotX(slotDragRef.current.origX + dxPct));
                      }}
                      onPointerUp={(e) => {
                        if (slotDragRef.current) {
                          e.currentTarget.releasePointerCapture(e.pointerId);
                          slotDragRef.current = null;
                        }
                      }}
                      style={{ left: `${flowerSlotX}%` }}
                      className="absolute bottom-3 -translate-x-1/2 h-9 px-1.5 rounded-t-md border-2 border-dashed border-zinc-900 bg-white/90 flex items-center justify-center text-[10px] font-bold text-zinc-900 cursor-grab active:cursor-grabbing shadow-sm"
                    >
                      🌱
                    </div>
                  </div>
                </div>
              </div>

              {flowerError && <p className="text-xs text-red-600">{flowerError}</p>}

              <div className="flex justify-end">
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingFlower}
                  className="bg-zinc-900 text-white hover:bg-zinc-800 rounded-xl text-xs"
                >
                  {savingFlower ? "심는 중..." : "취미 꽃 심기"}
                </Button>
              </div>
            </form>

            <div className="space-y-2">
              {hobbyFlowers.length === 0 ? (
                <p className="text-center text-xs text-zinc-500 py-4">
                  아직 심어진 취미 꽃이 없습니다.
                </p>
              ) : (
                hobbyFlowers.map((f) => {
                  const isEditing = editingFlowerId === f.id;
                  if (isEditing) {
                    return (
                      <div
                        key={f.id}
                        className="rounded-xl border border-zinc-900 bg-white p-3 space-y-2 text-xs"
                      >
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <Input
                            value={editFlowerTitle}
                            onChange={(e) => setEditFlowerTitle(e.target.value)}
                            placeholder="취미 이름"
                            className="h-8 text-xs sm:col-span-2"
                          />
                          <Input
                            type="number"
                            min={1}
                            value={editFlowerHours}
                            onChange={(e) => setEditFlowerHours(e.target.value)}
                            placeholder="목표 시간"
                            className="h-8 text-xs"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <Select
                            value={editFlowerType}
                            onValueChange={(v) => {
                              if (v) setEditFlowerType(v);
                            }}
                          >
                            <SelectTrigger className="h-8 w-32 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {FLOWER_OPTIONS.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value} className="text-xs">
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={savingFlowerEdit}
                              onClick={() => setEditingFlowerId(null)}
                              className="h-7 px-2.5 text-[11px]"
                            >
                              취소
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              disabled={savingFlowerEdit}
                              onClick={() => handleUpdateFlower(f)}
                              className="h-7 px-2.5 text-[11px] bg-zinc-900 text-white hover:bg-zinc-800"
                            >
                              {savingFlowerEdit ? "저장 중..." : "저장"}
                            </Button>
                          </div>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={f.id}
                      className="rounded-xl border border-zinc-300 bg-[#fbfaf7] px-3 py-2 flex items-center justify-between text-xs"
                    >
                      <div>
                        <span className="font-semibold text-zinc-900">{f.title}</span>
                        <span className="ml-2 text-zinc-500">
                          {FLOWER_OPTIONS.find((o) => o.value === f.flower_type)?.label ??
                            f.flower_type}{" "}
                          · {f.logged_minutes}분 / {f.target_hours}시간
                        </span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-zinc-500 hover:text-zinc-900"
                          onClick={() => {
                            setEditingFlowerId(f.id);
                            setEditFlowerTitle(f.title);
                            setEditFlowerType(f.flower_type);
                            setEditFlowerHours(String(f.target_hours));
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 text-zinc-500 hover:text-red-600"
                          onClick={() => handleDeleteFlower(f.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>

      {confirmDeleteSub && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-sm rounded-2xl border-2 border-[#434a39] bg-[#fdfaf0] p-5 text-[#2d3324] shadow-xl space-y-3">
            <h4 className="text-sm font-bold">세부 목표 삭제</h4>
            <p className="text-xs text-zinc-700">
              &lsquo;{confirmDeleteSub.title}&rsquo; 세부 목표를 삭제하시겠습니까?
              <br />
              연결된 활동 기록도 함께 삭제되며 나무 달성률이 재계산됩니다.
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setConfirmDeleteSub(null)}
                disabled={deletingSub}
                className="rounded-lg border border-zinc-400 px-3 py-1.5 text-xs font-semibold"
              >
                취소
              </button>
              <button
                type="button"
                disabled={deletingSub}
                onClick={async () => {
                  setDeletingSub(true);
                  try {
                    const res = await fetch(
                      `/api/sub-goals/${confirmDeleteSub.dbId}?ledgerMode=unlink`,
                      { method: "DELETE" }
                    );
                    if (res.ok) {
                      setSteps((prev) =>
                        prev.filter((s) => s.id !== confirmDeleteSub.id)
                      );
                      setConfirmDeleteSub(null);
                      onSaved();
                    }
                  } finally {
                    setDeletingSub(false);
                  }
                }}
                className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white"
              >
                {deletingSub ? "삭제 중..." : "삭제"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
