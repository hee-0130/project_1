"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Trash2 } from "lucide-react";
import type {
  HobbyFlower,
  Ledger,
  LedgerCategory,
  LedgerFlowType,
  LedgerLinkedType,
  LifeGoal,
  SubGoal,
} from "@/lib/types/garden";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const CATEGORY_LABEL: Record<LedgerCategory, string> = {
  goal: "목표",
  hobby: "취미",
  living: "생활비",
  etc: "기타",
};

interface LedgerPanelProps {
  ledgers: Ledger[];
  lifeGoal: LifeGoal | null;
  subGoals: SubGoal[];
  hobbyFlowers: HobbyFlower[];
  onUpdated: () => void;
  onGoToGarden?: () => void;
}

export function LedgerPanel({
  ledgers,
  lifeGoal,
  subGoals,
  hobbyFlowers,
  onUpdated,
  onGoToGarden,
}: LedgerPanelProps) {
  const today = new Date().toISOString().slice(0, 10);
  const [currentMonth, setCurrentMonth] = useState(today.slice(0, 7));
  const [showCalendar, setShowCalendar] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [flowFilter, setFlowFilter] = useState<"all" | LedgerFlowType>("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [flowType, setFlowType] = useState<LedgerFlowType>("expense");
  const [category, setCategory] = useState<LedgerCategory>("goal");
  const [amount, setAmount] = useState("");
  const [spentAt, setSpentAt] = useState(today);
  const [memo, setMemo] = useState("");
  const [linkedType, setLinkedType] = useState<LedgerLinkedType>("none");
  const [linkedId, setLinkedId] = useState("");
  const [generalTag, setGeneralTag] = useState("");
  const [saving, setSaving] = useState(false);
  const [savingsTargetInput, setSavingsTargetInput] = useState("100000");
  const [savingsState, setSavingsState] = useState<{
    title: string;
    target_amount: number;
    saved_amount: number;
    remaining_amount: number;
    progress_pct: number;
    is_unlocked: boolean;
  } | null>(null);
  const [savingGoalLoading, setSavingGoalLoading] = useState(false);
  const [monthlyBudget, setMonthlyBudget] = useState(500000);
  const [ledgerFilter, setLedgerFilter] = useState<"all" | "saving" | "fixed">("all");
  const [showSavingForm, setShowSavingForm] = useState(false);
  const [savingInputAmount, setSavingInputAmount] = useState("");
  const [savingInputMemo, setSavingInputMemo] = useState("돼지저금통 저금");
  const [savingInputDate, setSavingInputDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [savingFeedback, setSavingFeedback] = useState<{
    type: "error" | "success";
    message: string;
  } | null>(null);

  const loadSavingsGoal = async () => {
    try {
      const res = await fetch("/api/ledgers/savings-goal");
      if (res.ok) {
        const data = await res.json();
        setSavingsState(data);
        setSavingsTargetInput(String(data.target_amount ?? 100000));
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    void loadSavingsGoal();
  }, [ledgers.length]);

  const monthly = useMemo(
    () => ledgers.filter((l) => l.spent_at.startsWith(currentMonth)),
    [ledgers, currentMonth]
  );

  const dailySummary = useMemo(() => {
    const map = new Map<
      string,
      { income: number; expense: number; hasAuto: boolean }
    >();
    for (const item of monthly) {
      const prev = map.get(item.spent_at) ?? {
        income: 0,
        expense: 0,
        hasAuto: false,
      };
      if (item.flow_type === "income") prev.income += item.amount;
      else prev.expense += item.amount;
      if (item.source === "activity_auto") prev.hasAuto = true;
      map.set(item.spent_at, prev);
    }
    return map;
  }, [monthly]);

  const calendarCells = useMemo(() => {
    const [year, month] = currentMonth.split("-").map(Number);
    const firstDay = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
    return cells;
  }, [currentMonth]);

  const filtered = monthly.filter((l) => {
    if (selectedDate && l.spent_at !== selectedDate) return false;
    if (flowFilter !== "all" && l.flow_type !== flowFilter) return false;
    return true;
  });

  const totalIncome = monthly
    .filter((l) => l.flow_type === "income")
    .reduce((s, l) => s + l.amount, 0);
  const totalExpense = monthly
    .filter((l) => l.flow_type === "expense")
    .reduce((s, l) => s + l.amount, 0);
  const autoCount = monthly.filter((l) => l.source === "activity_auto").length;

  function shiftMonth(delta: number) {
    const [y, m] = currentMonth.split("-").map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setCurrentMonth(
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
    );
    setSelectedDate(null);
  }

  function resetForm() {
    setEditingId(null);
    setFlowType("expense");
    setCategory("goal");
    setAmount("");
    setSpentAt(today);
    setMemo("");
    setLinkedType("none");
    setLinkedId("");
    setGeneralTag("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;

    setSaving(true);
    const trimmedMemo = memo.trim();
    const taggedMemo =
      linkedType === "none" && generalTag && !trimmedMemo.startsWith(`[${generalTag}]`)
        ? trimmedMemo
          ? `[${generalTag}] ${trimmedMemo}`
          : `[${generalTag}]`
        : trimmedMemo;
    const payload = {
      flow_type: flowType,
      category,
      amount: Math.round(num),
      spent_at: spentAt,
      memo: taggedMemo,
      linked_type: linkedType,
      linked_id: linkedType === "none" ? null : linkedId || null,
    };

    if (editingId) {
      await fetch(`/api/ledgers/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } else {
      await fetch("/api/ledgers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    }

    setSaving(false);
    resetForm();
    onUpdated();
  }

  async function handleDelete(item: Ledger) {
    const clearQuery =
      item.source === "activity_auto" &&
      window.confirm(
        "연결된 활동 기록의 감지 금액도 함께 초기화할까요? (취소 시 가계부 내역만 삭제)"
      )
        ? "?clear_amount=1"
        : "";
    await fetch(`/api/ledgers/${item.id}${clearQuery}`, { method: "DELETE" });
    onUpdated();
  }

  return (
    <div className="space-y-4">
      {savingsState && (
        <div className="rounded-xl border border-zinc-800 bg-[#fbfaf7] p-3.5 text-xs space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <img
                src="/household%20account%20book/pig.png"
                alt="돼지저금통"
                className="h-9 w-9 object-contain"
              />
              <div>
                <div className="flex items-center gap-1.5 font-bold text-zinc-900">
                  <span>
                    {savingsState.title} ({savingsState.progress_pct}%)
                  </span>
                  <Badge
                    variant="outline"
                    className={`text-[10px] ${
                      savingsState.is_unlocked
                        ? "border-[#4d6b2a] bg-[#eef5e3] text-[#2d4018]"
                        : "border-zinc-400 text-zinc-600"
                    }`}
                  >
                    {savingsState.is_unlocked ? "화원에 입주 완료" : "잠김"}
                  </Badge>
                </div>
                <div className="text-[11px] text-zinc-600">
                  현재 저금액 {savingsState.saved_amount.toLocaleString("ko-KR")}원 / 목표{" "}
                  {savingsState.target_amount.toLocaleString("ko-KR")}원 · 남은 금액{" "}
                  {savingsState.remaining_amount.toLocaleString("ko-KR")}원
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <Input
                type="number"
                min={1000}
                step={1000}
                value={savingsTargetInput}
                onChange={(e) => setSavingsTargetInput(e.target.value)}
                className="h-7 w-28 border-zinc-400 bg-white text-xs"
              />
              <Button
                type="button"
                size="sm"
                onClick={() => setShowSavingForm((v) => !v)}
                className="h-7 rounded-lg border border-zinc-800 bg-white px-2.5 text-[11px] font-semibold text-zinc-900 hover:bg-zinc-100"
              >
                + 저금하기
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={savingGoalLoading}
                onClick={async () => {
                  const num = Number(savingsTargetInput);
                  if (!Number.isFinite(num) || num <= 0) return;
                  setSavingGoalLoading(true);
                  try {
                    const res = await fetch("/api/ledgers/savings-goal", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        title: savingsState.title,
                        target_amount: num,
                      }),
                    });
                    if (res.ok) {
                      const data = await res.json();
                      setSavingsState(data);
                      onUpdated();
                    }
                  } finally {
                    setSavingGoalLoading(false);
                  }
                }}
                className="h-7 rounded-lg bg-[#4d6b2a] px-2.5 text-[11px] text-white hover:bg-[#3f5821]"
              >
                목표 저장
              </Button>
            </div>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200">
            <div
              className="h-full rounded-full bg-[#5f7d36] transition-all"
              style={{ width: `${savingsState.progress_pct}%` }}
            />
          </div>

          {showSavingForm && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#8ba866] bg-white p-2.5">
              <input
                type="number"
                min={100}
                step={1000}
                placeholder="저금 금액(원)"
                value={savingInputAmount}
                onChange={(e) => setSavingInputAmount(e.target.value)}
                className="w-28 rounded border border-zinc-300 px-2 py-1 text-xs"
              />
              <input
                type="text"
                placeholder="메모"
                value={savingInputMemo}
                onChange={(e) => setSavingInputMemo(e.target.value)}
                className="min-w-[120px] flex-1 rounded border border-zinc-300 px-2 py-1 text-xs"
              />
              <input
                type="date"
                value={savingInputDate}
                onChange={(e) => setSavingInputDate(e.target.value)}
                className="rounded border border-zinc-300 px-2 py-1 text-xs"
              />
              <Button
                type="button"
                size="sm"
                disabled={savingGoalLoading}
                onClick={async () => {
                  const amt = Number(savingInputAmount);
                  if (!Number.isFinite(amt) || amt <= 0) {
                    setSavingFeedback({
                      type: "error",
                      message: "저금 금액을 1원 이상 입력해 주세요.",
                    });
                    return;
                  }
                  setSavingGoalLoading(true);
                  setSavingFeedback(null);
                  try {
                    const res = await fetch("/api/ledgers", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        flow_type: "income",
                        category: "saving",
                        linked_type: "none",
                        amount: Math.round(amt),
                        memo: savingInputMemo.trim() || "돼지저금통 저금",
                        spent_at: savingInputDate,
                      }),
                    });
                    const resData = await res.json().catch(() => null);
                    if (!res.ok) {
                      setSavingFeedback({
                        type: "error",
                        message: `저금 저장 실패 (${res.status}): ${resData?.error ?? "요청을 처리할 수 없습니다."}`,
                      });
                      return;
                    }

                    setSavingInputAmount("");
                    setShowSavingForm(false);
                    await fetch("/api/ledgers/savings-goal", {
                      method: "PUT",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        title: savingsState.title,
                        target_amount: savingsState.target_amount,
                      }),
                    });
                    await loadSavingsGoal();
                    onUpdated();
                    setSavingFeedback({
                      type: "success",
                      message: `${Math.round(amt).toLocaleString("ko-KR")}원 저금이 저장되었습니다.`,
                    });
                  } catch {
                    setSavingFeedback({
                      type: "error",
                      message: "네트워크 오류로 저금을 저장하지 못했습니다.",
                    });
                  } finally {
                    setSavingGoalLoading(false);
                  }
                }}
                className="h-7 rounded-lg bg-[#4d6b2a] px-3 text-[11px] text-white hover:bg-[#3f5821]"
              >
                {savingGoalLoading ? "저장 중..." : "저금 저장"}
              </Button>
            </div>
          )}

          {savingFeedback && (
            <p
              className={`rounded-lg px-3 py-1.5 text-[11px] font-medium ${
                savingFeedback.type === "error"
                  ? "bg-red-50 text-red-700 border border-red-200"
                  : "bg-[#eef5e3] text-[#2d4018] border border-[#8ba866]"
              }`}
            >
              {savingFeedback.message}
            </p>
          )}

          {savingsState.is_unlocked && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-[#8ba866] bg-[#eef5e3] px-3 py-1.5 text-[11px] text-[#2d4018]">
              <span>🎉 저금 목표 달성! 화원에 돼지(pig) 친구가 찾아왔어요.</span>
              {onGoToGarden && (
                <button
                  type="button"
                  onClick={onGoToGarden}
                  className="shrink-0 rounded-full bg-[#4d6b2a] px-2.5 py-0.5 text-[10px] font-semibold text-white hover:bg-[#3f5821] cursor-pointer"
                >
                  화원으로 이동
                </button>
              )}
            </div>
          )}

          {/* 월간 예산 대비 지출 바 & 필터 */}
          {(() => {
            const thisMonth = new Date().toISOString().slice(0, 7);
            const monthExpense = ledgers
              .filter(
                (l) =>
                  l.flow_type === "expense" &&
                  String(l.spent_at).startsWith(thisMonth)
              )
              .reduce((s, l) => s + Number(l.amount ?? 0), 0);
            const budgetPct = Math.min(
              100,
              Math.floor((monthExpense / Math.max(1, monthlyBudget)) * 100)
            );
            const remainingBudget = Math.max(monthlyBudget - monthExpense, 0);
            const savingCount = ledgers.filter(
              (l) =>
                (l.category as string) === "saving" ||
                (l.category as string) === "저금"
            ).length;

            return (
              <div className="border-t border-zinc-200 pt-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-zinc-800">
                    이번 달 지출 {monthExpense.toLocaleString("ko-KR")}원 / 잔여 예산{" "}
                    {remainingBudget.toLocaleString("ko-KR")}원 ({budgetPct}%)
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="text-zinc-500">월 예산:</span>
                    <input
                      type="number"
                      min={10000}
                      step={10000}
                      value={monthlyBudget}
                      onChange={(e) =>
                        setMonthlyBudget(Math.max(10000, Number(e.target.value) || 0))
                      }
                      className="w-24 rounded border border-zinc-300 bg-white px-1.5 py-0.5 text-[11px]"
                    />
                  </div>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200">
                  <div
                    className={`h-full rounded-full transition-all ${
                      budgetPct >= 90 ? "bg-red-500" : "bg-amber-500"
                    }`}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <span className="text-[10px] text-zinc-500">
                    저금 기록 {savingCount}회
                  </span>
                </div>
              </div>
            );
          })()}
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-zinc-900">개미굴 가계부</h2>
          <p className="text-xs text-zinc-500">
            목표·취미 자원과 활동 기록이 양방향으로 연결됩니다.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCalendar((prev) => !prev)}
            title="월간 달력 보기"
            className={`h-7 px-2 rounded-full border text-xs transition cursor-pointer ${
              showCalendar
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-400 bg-white text-zinc-900 hover:border-zinc-900"
            }`}
          >
            📅
          </button>
          <Button
            type="button"
            size="icon"
            variant="outline"
            onClick={() => shiftMonth(-1)}
            className="h-7 w-7 rounded-full border-zinc-400"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </Button>
          <span className="text-xs font-bold text-zinc-900">{currentMonth}</span>
          <Button
            type="button"
            size="icon"
            variant="outline"
            onClick={() => shiftMonth(1)}
            className="h-7 w-7 rounded-full border-zinc-400"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* 요약 카드 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
        <div className="sketch-box-soft p-2.5">
          <p className="text-[11px] text-zinc-500">총 수입</p>
          <p className="text-sm font-bold text-zinc-900">
            +{totalIncome.toLocaleString("ko-KR")}원
          </p>
        </div>
        <div className="sketch-box-soft p-2.5">
          <p className="text-[11px] text-zinc-500">총 지출</p>
          <p className="text-sm font-bold text-zinc-900">
            -{totalExpense.toLocaleString("ko-KR")}원
          </p>
        </div>
        <div className="sketch-box-soft p-2.5">
          <p className="text-[11px] text-zinc-500">순액</p>
          <p className="text-sm font-bold text-zinc-900">
            {(totalIncome - totalExpense).toLocaleString("ko-KR")}원
          </p>
        </div>
        <div className="sketch-box-soft p-2.5">
          <p className="text-[11px] text-zinc-500">자동연동</p>
          <p className="text-sm font-bold text-zinc-900">{autoCount}건</p>
        </div>
      </div>

      {/* 월간 달력 뷰 */}
      {showCalendar && (
        <div className="sketch-box-soft p-3 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-zinc-900">{currentMonth} 달력</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                className="rounded-lg border border-zinc-300 bg-white px-2 py-0.5 text-[11px] hover:border-zinc-800 cursor-pointer"
              >
                이전 달
              </button>
              <button
                type="button"
                onClick={() => {
                  setCurrentMonth(today.slice(0, 7));
                  setSelectedDate(null);
                }}
                className="rounded-lg border border-zinc-300 bg-white px-2 py-0.5 text-[11px] hover:border-zinc-800 cursor-pointer"
              >
                이번 달
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                className="rounded-lg border border-zinc-300 bg-white px-2 py-0.5 text-[11px] hover:border-zinc-800 cursor-pointer"
              >
                다음 달
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-zinc-500">
            {["일", "월", "화", "수", "목", "금", "토"].map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((day, idx) => {
              if (day === null) {
                return <div key={`empty-${idx}`} className="min-h-[54px]" />;
              }
              const dateStr = `${currentMonth}-${String(day).padStart(2, "0")}`;
              const summary = dailySummary.get(dateStr);
              const isToday = dateStr === today;
              const isSelected = dateStr === selectedDate;

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() =>
                    setSelectedDate(isSelected ? null : dateStr)
                  }
                  className={`min-h-[54px] rounded-lg border p-1 flex flex-col items-start justify-between text-left transition cursor-pointer ${
                    isSelected
                      ? "border-2 border-zinc-900 bg-white"
                      : "border-zinc-200 bg-white/80 hover:border-zinc-500"
                  }`}
                >
                  <div className="w-full flex items-center justify-between">
                    <span
                      className={`text-[10px] font-semibold px-1 rounded-full ${
                        isToday ? "border border-zinc-900" : "text-zinc-800"
                      }`}
                    >
                      {day}
                    </span>
                    {summary?.hasAuto && (
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-zinc-900"
                        title="기록 자동연동 포함"
                      />
                    )}
                  </div>

                  {summary && (
                    <div className="w-full space-y-0.5 text-[9px] leading-tight truncate">
                      {summary.income > 0 && (
                        <p className="text-zinc-700 underline decoration-dotted truncate">
                          +{summary.income.toLocaleString("ko-KR")}
                        </p>
                      )}
                      {summary.expense > 0 && (
                        <p className="text-zinc-900 font-semibold truncate">
                          -{summary.expense.toLocaleString("ko-KR")}
                        </p>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* 입력 폼 */}
      <form onSubmit={handleSubmit} className="sketch-box-soft p-3 space-y-2.5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <Select
            value={flowType}
            onValueChange={(v) => {
              if (v) setFlowType(v as LedgerFlowType);
            }}
          >
            <SelectTrigger className="h-8 text-xs border-zinc-800 bg-white">
              <SelectValue>{flowType === "income" ? "수입" : "지출"}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="expense">지출</SelectItem>
              <SelectItem value="income">수입</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={category}
            onValueChange={(v) => {
              if (!v) return;
              const nextCat = v as LedgerCategory;
              setCategory(nextCat);
              if (nextCat === "goal") {
                if (subGoals.length > 0) {
                  setLinkedType("sub_goal");
                  setLinkedId(subGoals[0].id);
                } else if (lifeGoal) {
                  setLinkedType("life_goal");
                  setLinkedId(lifeGoal.id);
                }
              } else if (nextCat === "hobby") {
                if (hobbyFlowers.length > 0) {
                  setLinkedType("hobby_flower");
                  setLinkedId(hobbyFlowers[0].id);
                }
              } else {
                setLinkedType("none");
                setLinkedId("");
              }
            }}
          >
            <SelectTrigger className="h-8 text-xs border-zinc-800 bg-white">
              <SelectValue>{CATEGORY_LABEL[category]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="goal">목표</SelectItem>
              <SelectItem value="hobby">취미</SelectItem>
              <SelectItem value="living">생활비</SelectItem>
              <SelectItem value="etc">기타</SelectItem>
            </SelectContent>
          </Select>

          <Input
            type="number"
            min={1}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="금액(원)"
            required
            className="h-8 text-xs border-zinc-800 bg-white"
          />

          <Input
            type="date"
            value={spentAt}
            onChange={(e) => setSpentAt(e.target.value)}
            required
            className="h-8 text-xs border-zinc-800 bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={linkedType}
            onValueChange={(v) => {
              if (!v) return;
              const next = v as LedgerLinkedType;
              setLinkedType(next);
              if (next === "life_goal") setLinkedId(lifeGoal?.id ?? "");
              else if (next === "sub_goal") setLinkedId(subGoals[0]?.id ?? "");
              else if (next === "hobby_flower") setLinkedId(hobbyFlowers[0]?.id ?? "");
              else setLinkedId("");
            }}
          >
            <SelectTrigger className="h-8 w-36 text-xs border-zinc-800 bg-white">
              <SelectValue>
                {linkedType === "none"
                  ? "연결 안 함"
                  : linkedType === "life_goal"
                  ? "인생 목표"
                  : linkedType === "sub_goal"
                  ? "세부 목표"
                  : "취미 꽃"}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">연결 안 함</SelectItem>
              {lifeGoal && <SelectItem value="life_goal">인생 목표</SelectItem>}
              {subGoals.length > 0 && (
                <SelectItem value="sub_goal">세부 목표</SelectItem>
              )}
              {hobbyFlowers.length > 0 && (
                <SelectItem value="hobby_flower">취미 꽃</SelectItem>
              )}
            </SelectContent>
          </Select>

          {linkedType === "sub_goal" && subGoals.length > 0 && (
            <Select
              value={linkedId || subGoals[0].id}
              onValueChange={(v) => {
                if (v) setLinkedId(v);
              }}
            >
              <SelectTrigger className="h-8 w-44 text-xs border-zinc-800 bg-white">
                <SelectValue>
                  {subGoals.find((g) => g.id === (linkedId || subGoals[0].id))?.title ?? "세부 목표 선택"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {subGoals.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {linkedType === "hobby_flower" && hobbyFlowers.length > 0 && (
            <Select
              value={linkedId || hobbyFlowers[0].id}
              onValueChange={(v) => {
                if (v) setLinkedId(v);
              }}
            >
              <SelectTrigger className="h-8 w-44 text-xs border-zinc-800 bg-white">
                <SelectValue>
                  {hobbyFlowers.find((f) => f.id === (linkedId || hobbyFlowers[0].id))?.title ?? "취미 선택"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {hobbyFlowers.map((f) => (
                  <SelectItem key={f.id} value={f.id}>
                    {f.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {linkedType === "none" && (
            <Select
              value={generalTag || "none"}
              onValueChange={(v) => {
                if (v) setGeneralTag(v === "none" ? "" : v);
              }}
            >
              <SelectTrigger className="h-8 w-36 text-xs border-zinc-800 bg-white">
                <SelectValue>{generalTag || "일반 분류 선택"}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">일반 분류 없음</SelectItem>
                <SelectItem value="고정비/구독">고정비/구독</SelectItem>
                <SelectItem value="저금">저금</SelectItem>
                <SelectItem value="쇼핑">쇼핑</SelectItem>
                <SelectItem value="생활비">생활비</SelectItem>
                <SelectItem value="식비">식비</SelectItem>
                <SelectItem value="기타">기타</SelectItem>
              </SelectContent>
            </Select>
          )}

          <Input
            value={memo}
            onChange={(e) => setMemo(e.target.value)}
            placeholder="메모 입력"
            className="h-8 text-xs border-zinc-800 bg-white flex-1 min-w-[140px]"
          />

          {editingId && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={resetForm}
              className="h-8 text-xs"
            >
              취소
            </Button>
          )}
          <Button
            type="submit"
            size="sm"
            disabled={saving}
            className="h-8 bg-zinc-900 text-white hover:bg-zinc-800 text-xs"
          >
            {saving ? "저장 중..." : editingId ? "수정" : "등록"}
          </Button>
        </div>
      </form>

      {/* 필터 바 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(["all", "expense", "income"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFlowFilter(f)}
              className={`rounded-full border px-3 py-1 text-[11px] cursor-pointer ${
                flowFilter === f
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-300 bg-[#fbfaf7] text-zinc-700"
              }`}
            >
              {f === "all" ? "전체" : f === "expense" ? "지출" : "수입"}
            </button>
          ))}
        </div>

        {selectedDate && (
          <div className="flex items-center gap-2 text-[11px]">
            <span className="font-semibold text-zinc-900">
              선택일: {selectedDate}
            </span>
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="rounded-full border border-zinc-400 bg-white px-2.5 py-0.5 hover:border-zinc-900 cursor-pointer"
            >
              전체 날짜 보기
            </button>
          </div>
        )}
      </div>

      {/* 내역 목록 */}
      {filtered.length === 0 ? (
        <div className="text-center text-xs text-zinc-500 py-8 space-y-2">
          <p>
            {selectedDate
              ? `${selectedDate}에 등록된 가계부 내역이 없습니다.`
              : "해당 월의 가계부 내역이 없습니다."}
          </p>
          {selectedDate && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setSpentAt(selectedDate)}
              className="border-zinc-800 rounded-xl text-xs"
            >
              이 날짜에 수입/지출 추가
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-2 max-h-[260px] overflow-y-auto pr-1">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-zinc-300 bg-[#fbfaf7] px-3 py-2 flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-zinc-500">{item.spent_at}</span>
                  <Badge variant="outline" className="border-zinc-400 text-[10px]">
                    {CATEGORY_LABEL[item.category]}
                  </Badge>
                  {item.source === "activity_auto" && (
                    <Badge
                      variant="outline"
                      className="border-zinc-900 bg-white text-[10px]"
                    >
                      자동연동
                    </Badge>
                  )}
                </div>
                <p className="font-medium text-zinc-900 truncate">
                  {item.memo || "(메모 없음)"}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span className="font-bold text-zinc-900">
                  {item.flow_type === "income" ? "+" : "-"}
                  {item.amount.toLocaleString("ko-KR")}원
                </span>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-zinc-600"
                  onClick={() => {
                    setEditingId(item.id);
                    setFlowType(item.flow_type);
                    setCategory(item.category);
                    setAmount(String(item.amount));
                    setSpentAt(item.spent_at);
                    setMemo(item.memo);
                    setLinkedType(item.linked_type);
                    setLinkedId(item.linked_id ?? "");
                  }}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7 text-zinc-600 hover:text-red-600"
                  onClick={() => handleDelete(item)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
