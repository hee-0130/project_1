"use client";

import { useMemo, useState } from "react";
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
}

export function LedgerPanel({
  ledgers,
  lifeGoal,
  subGoals,
  hobbyFlowers,
  onUpdated,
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
  const [saving, setSaving] = useState(false);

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
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) return;

    setSaving(true);
    const payload = {
      flow_type: flowType,
      category,
      amount: Math.round(num),
      spent_at: spentAt,
      memo: memo.trim(),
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
              if (v) setCategory(v as LedgerCategory);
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
