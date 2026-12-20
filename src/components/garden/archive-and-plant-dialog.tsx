"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BookMarked, Plus, Sparkles, Trash2, X } from "lucide-react";
import { TREE_SPECIES_LABEL, type TreeSpeciesKey } from "@/lib/garden/assets";
import type { LifeGoal } from "@/lib/types/garden";

interface ArchiveAndPlantDialogProps {
  open: boolean;
  onClose: () => void;
  lifeGoal: LifeGoal;
  onSuccess?: (signKeyword: string) => void;
}

interface NewSubGoalRow {
  title: string;
  target_hours: number;
}

export function ArchiveAndPlantDialog({
  open,
  onClose,
  lifeGoal,
  onSuccess,
}: ArchiveAndPlantDialogProps) {
  const router = useRouter();
  const [archiveNoteTitle, setArchiveNoteTitle] = useState(lifeGoal.title);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetHours, setTargetHours] = useState(100);
  const [treeSpecies, setTreeSpecies] = useState(lifeGoal.tree_species || "oak");
  const [subGoals, setSubGoals] = useState<NewSubGoalRow[]>([
    { title: "", target_hours: 20 },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleAddSubGoal = () => {
    if (subGoals.length >= 8) return;
    setSubGoals((prev) => [...prev, { title: "", target_hours: 20 }]);
  };

  const handleRemoveSubGoal = (idx: number) => {
    setSubGoals((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("새 인생 목표 제목을 입력해 주세요.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const validSubs = subGoals
        .map((sg, idx) => ({
          title: sg.title.trim(),
          target_hours: Math.max(1, Number(sg.target_hours) || 20),
          branch_slot: idx + 1,
        }))
        .filter((sg) => sg.title.length > 0)
        .slice(0, 8);

      const res = await fetch("/api/life-goals/archive-and-plant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          archive_note_title: archiveNoteTitle.trim() || lifeGoal.title,
          title: title.trim(),
          description: description.trim(),
          tree_species: treeSpecies,
          target_hours: Math.max(1, Number(targetHours) || 100),
          sub_goals: validSubs,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error ?? "보관 및 새 나무 심기에 실패했습니다.");
        return;
      }

      if (onSuccess && data?.sign_keyword) {
        onSuccess(data.sign_keyword);
      }
      router.refresh();
      onClose();
    } catch {
      setError("네트워크 오류가 발생했습니다.");
    } finally {
      setSubmitting(false);
    }
  };

  const loggedHours = Math.round((lifeGoal.logged_minutes / 60) * 10) / 10;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-[#434a39] bg-[#fdfaf0] p-5 text-[#2d3324] shadow-xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1 text-[#5c654d] hover:bg-[#e8e2cc]"
          aria-label="닫기"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e6efd8] text-[#4d6b2a]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold">만개한 나무 보관 & 새 나무 심기</h2>
            <p className="text-xs text-[#636b54]">
              100% 달성한 나무를 노트로 보관하고 새로운 여정을 시작해요.
            </p>
          </div>
        </div>

        <div className="mb-4 rounded-xl border border-[#cfc8b0] bg-[#f4efe0] p-3 text-xs">
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-[#4d6b2a]">
            <BookMarked className="h-4 w-4" />
            <span>보관할 만개 나무: {lifeGoal.title}</span>
          </div>
          <p className="text-[#5d6450]">
            누적 투자 {loggedHours}시간 / 목표 {lifeGoal.target_hours}시간 · 달성률{" "}
            {lifeGoal.progress}%
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5 text-sm">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#4c5340]">
              보관 노트 제목
            </label>
            <input
              type="text"
              value={archiveNoteTitle}
              onChange={(e) => setArchiveNoteTitle(e.target.value)}
              placeholder={lifeGoal.title}
              className="w-full rounded-lg border border-[#c5bea4] bg-white px-3 py-2 text-sm outline-none focus:border-[#5f7d36]"
            />
          </div>

          <hr className="border-[#dfd8c0]" />

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#4c5340]">
              새 인생 목표 제목 *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="예: 나만의 작은 서점 열기"
              required
              className="w-full rounded-lg border border-[#c5bea4] bg-white px-3 py-2 text-sm outline-none focus:border-[#5f7d36]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#4c5340]">
              목표 설명
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="새 나무와 함께 이루고 싶은 다짐을 적어보세요."
              className="w-full rounded-lg border border-[#c5bea4] bg-white px-3 py-2 text-sm outline-none focus:border-[#5f7d36]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4c5340]">
                목표 시간 (시간)
              </label>
              <input
                type="number"
                min={1}
                max={100000}
                value={targetHours}
                onChange={(e) => setTargetHours(Number(e.target.value))}
                className="w-full rounded-lg border border-[#c5bea4] bg-white px-3 py-2 text-sm outline-none focus:border-[#5f7d36]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#4c5340]">
                나무 수종
              </label>
              <select
                value={treeSpecies}
                onChange={(e) => setTreeSpecies(e.target.value)}
                className="w-full rounded-lg border border-[#c5bea4] bg-white px-3 py-2 text-sm outline-none focus:border-[#5f7d36]"
              >
                {(Object.keys(TREE_SPECIES_LABEL) as TreeSpeciesKey[]).map((key) => (
                  <option key={key} value={key}>
                    {TREE_SPECIES_LABEL[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label className="text-xs font-semibold text-[#4c5340]">
                새 세부 목표 (최대 8개)
              </label>
              {subGoals.length < 8 && (
                <button
                  type="button"
                  onClick={handleAddSubGoal}
                  className="inline-flex items-center gap-1 rounded-md bg-[#e8efd9] px-2 py-1 text-xs font-semibold text-[#466424] hover:bg-[#dbe6c5]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  추가
                </button>
              )}
            </div>
            <div className="space-y-2">
              {subGoals.map((sg, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={sg.title}
                    onChange={(e) =>
                      setSubGoals((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, title: e.target.value } : item
                        )
                      )
                    }
                    placeholder={`세부 목표 ${idx + 1}`}
                    className="flex-1 rounded-lg border border-[#c5bea4] bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#5f7d36]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={10000}
                    value={sg.target_hours}
                    onChange={(e) =>
                      setSubGoals((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, target_hours: Number(e.target.value) }
                            : item
                        )
                      )
                    }
                    className="w-20 rounded-lg border border-[#c5bea4] bg-white px-2 py-1.5 text-xs outline-none focus:border-[#5f7d36]"
                  />
                  <span className="text-xs text-[#636b54]">시간</span>
                  {subGoals.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleRemoveSubGoal(idx)}
                      className="rounded p-1 text-[#8a554c] hover:bg-[#f2e2df]"
                      aria-label="세부 목표 삭제"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-lg bg-[#fbe9e7] px-3 py-2 text-xs text-[#b71c1c]">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-[#c5bea4] px-4 py-2 text-xs font-semibold text-[#555d47] hover:bg-[#efead8]"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#4d6b2a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3f5821] disabled:opacity-60"
            >
              {submitting ? "보관 및 심는 중..." : "노트에 보관하고 새 나무 심기"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
