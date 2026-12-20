"use client";

import { useState } from "react";
import { BookOpen, Calendar, Clock, TreeDeciduous, X } from "lucide-react";
import type { ActivityLog, LifeGoal, SubGoal } from "@/lib/types/garden";

interface ArchivedTreeNotesDialogProps {
  open: boolean;
  onClose: () => void;
  archivedGoals: LifeGoal[];
  allSubGoals: SubGoal[];
  activityLogs: ActivityLog[];
}

export function ArchivedTreeNotesDialog({
  open,
  onClose,
  archivedGoals,
  allSubGoals,
  activityLogs,
}: ArchivedTreeNotesDialogProps) {
  const [selectedId, setSelectedId] = useState<string | null>(
    archivedGoals[0]?.id ?? null
  );

  if (!open) return null;

  const selectedGoal =
    archivedGoals.find((g) => g.id === selectedId) ?? archivedGoals[0] ?? null;

  const goalSubs = selectedGoal
    ? allSubGoals.filter((sg) => sg.life_goal_id === selectedGoal.id)
    : [];

  const goalLogs = selectedGoal
    ? activityLogs.filter((log) => log.life_goal_id === selectedGoal.id)
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="relative flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border-2 border-[#434a39] bg-[#fdfaf0] text-[#2d3324] shadow-xl">
        <div className="flex items-center justify-between border-b border-[#dfd8c0] px-5 py-4">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[#4d6b2a]" />
            <h2 className="text-lg font-bold">만개한 나무 노트 보관함</h2>
            <span className="rounded-full bg-[#e6efd8] px-2 py-0.5 text-xs font-semibold text-[#466424]">
              {archivedGoals.length}권
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-[#5c654d] hover:bg-[#e8e2cc]"
            aria-label="닫기"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {archivedGoals.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center text-sm text-[#636b54]">
            <TreeDeciduous className="h-10 w-10 text-[#9aa48a]" />
            <p className="font-semibold">아직 보관된 만개 나무 노트가 없어요.</p>
            <p className="text-xs">
              인생 목표 나무가 100% 만개하면 하나의 노트로 보관하고 새 나무를 심을 수 있어요.
            </p>
          </div>
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[220px_1fr]">
            <div className="overflow-y-auto border-b border-[#dfd8c0] bg-[#f6f1e2] p-3 md:border-b-0 md:border-r">
              <div className="space-y-1.5">
                {archivedGoals.map((goal) => {
                  const active = selectedGoal?.id === goal.id;
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => setSelectedId(goal.id)}
                      className={`w-full rounded-xl border px-3 py-2.5 text-left transition ${
                        active
                          ? "border-[#4d6b2a] bg-[#e9f1dc] text-[#263218]"
                          : "border-transparent bg-white/70 text-[#4e5542] hover:bg-white"
                      }`}
                    >
                      <div className="truncate text-xs font-bold">
                        {goal.archive_note_title || goal.title}
                      </div>
                      <div className="mt-1 text-[11px] text-[#6d745f]">
                        {goal.archived_at
                          ? new Date(goal.archived_at).toLocaleDateString("ko-KR")
                          : "보관됨"}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedGoal && (
              <div className="overflow-y-auto p-5 space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-[#2d3324]">
                    {selectedGoal.archive_note_title || selectedGoal.title}
                  </h3>
                  {selectedGoal.description && (
                    <p className="mt-1 text-xs text-[#5d6450]">
                      {selectedGoal.description}
                    </p>
                  )}
                  <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-[#555d47]">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#f2ecda] px-2.5 py-1">
                      <Clock className="h-3.5 w-3.5 text-[#4d6b2a]" />
                      총 {Math.round((selectedGoal.logged_minutes / 60) * 10) / 10}시간 / 목표{" "}
                      {selectedGoal.target_hours}시간
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#f2ecda] px-2.5 py-1">
                      <Calendar className="h-3.5 w-3.5 text-[#4d6b2a]" />
                      만개일:{" "}
                      {selectedGoal.completed_at
                        ? new Date(selectedGoal.completed_at).toLocaleDateString("ko-KR")
                        : "-"}
                    </span>
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-bold text-[#4c5340]">
                    세부 목표 ({goalSubs.length}개)
                  </h4>
                  {goalSubs.length === 0 ? (
                    <p className="text-xs text-[#7a826c]">등록된 세부 목표가 없습니다.</p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {goalSubs.map((sg) => (
                        <div
                          key={sg.id}
                          className="rounded-lg border border-[#dfd8c0] bg-white px-3 py-2 text-xs"
                        >
                          <div className="font-semibold text-[#2d3324]">{sg.title}</div>
                          <div className="mt-0.5 text-[11px] text-[#636b54]">
                            {Math.round((sg.logged_minutes / 60) * 10) / 10}h /{" "}
                            {sg.target_hours}h ({sg.progress}%)
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-bold text-[#4c5340]">
                    활동 기록 ({goalLogs.length}건)
                  </h4>
                  {goalLogs.length === 0 ? (
                    <p className="text-xs text-[#7a826c]">기록된 활동이 없습니다.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {goalLogs.map((log) => (
                        <div
                          key={log.id}
                          className="flex items-start justify-between gap-3 rounded-lg border border-[#e5dec8] bg-white px-3 py-2 text-xs"
                        >
                          <div>
                            <p className="text-[#2d3324]">
                              {log.note || "활동 기록"}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#7a826c]">
                              {new Date(log.logged_at).toLocaleDateString("ko-KR")}
                            </p>
                          </div>
                          <span className="shrink-0 font-semibold text-[#4d6b2a]">
                            +{log.minutes}분
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
