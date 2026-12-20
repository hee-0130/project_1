"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Diary, DiaryWeather } from "@/lib/types/garden";
import { ANIMAL_CATALOG } from "@/lib/garden/assets";
import { WEATHER_LABEL, WeatherHeaderIcon } from "@/components/garden/weather-sky-layer";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

interface DiaryPanelProps {
  userId: string;
  diaries: Diary[];
  onSaved: (weather: DiaryWeather) => void;
}

export function DiaryPanel({ userId, diaries, onSaved }: DiaryPanelProps) {
  const supabase = createClient();
  const today = new Date().toISOString().slice(0, 10);

  const [diaryDate, setDiaryDate] = useState(today);
  const [content, setContent] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editingDiary, setEditingDiary] = useState<Diary | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editWeather, setEditWeather] = useState<DiaryWeather>("sunny");
  const [reanalyzeWeather, setReanalyzeWeather] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [lastResult, setLastResult] = useState<{
    weather: DiaryWeather;
    comment: string;
    isFallback: boolean;
  } | null>(null);

  async function unlockWeatherVisitors(weather: DiaryWeather) {
    const matched = ANIMAL_CATALOG.filter((a) => {
      if (a.visitor_group !== "weather") return false;
      if (a.trigger_key === "cloudy_foggy") {
        return weather === "cloudy" || weather === "foggy";
      }
      return a.trigger_key === weather;
    });

    if (matched.length === 0) return;

    const now = new Date().toISOString();
    await supabase.from("garden_visitors").upsert(
      matched.map((a) => ({
        user_id: userId,
        species_code: a.species_code,
        species_name: a.species_name,
        visitor_group: a.visitor_group,
        trigger_key: a.trigger_key,
        category: a.category,
        is_unlocked: true,
        unlocked_at: now,
      })),
      { onConflict: "user_id,species_code" }
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) {
      setError("일기 내용을 입력해 주세요.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const analyzeRes = await fetch("/api/diary/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content.trim() }),
      });

      const analyzed = await analyzeRes.json();
      const weather: DiaryWeather = analyzed.weather ?? "cloudy";
      const aiComment: string =
        analyzed.ai_comment ??
        "오늘 하루도 수고했어요. 잠시 숨을 고르며 마음을 쉬어가요.";
      const isFallback = Boolean(analyzed.is_fallback);

      const { error: insertErr } = await supabase.from("diaries").insert({
        user_id: userId,
        diary_date: diaryDate,
        content: content.trim(),
        weather,
        ai_comment: aiComment,
      });

      if (insertErr) {
        setError("일기 저장에 실패했습니다.");
        setSaving(false);
        return;
      }

      await unlockWeatherVisitors(weather);

      setLastResult({ weather, comment: aiComment, isFallback });
      setContent("");
      setSaving(false);
      onSaved(weather);
    } catch {
      setError("일기 처리 중 오류가 발생했습니다.");
      setSaving(false);
    }
  }

  async function handleDelete(diaryId: string) {
    await supabase
      .from("diaries")
      .delete()
      .eq("id", diaryId)
      .eq("user_id", userId);
    onSaved(diaries[0]?.weather ?? "sunny");
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-base font-bold text-zinc-900">
          하늘 일기장 · 마음의 날씨
        </h2>
        <p className="text-xs text-zinc-500">
          오늘의 감정을 적으면 AI 정원지기가 화원의 날씨를 읽어드립니다.
        </p>
      </div>

      <Tabs defaultValue="write" className="w-full">
        <TabsList className="grid w-full max-w-xs grid-cols-2 bg-zinc-100 p-1 rounded-xl border border-zinc-300">
          <TabsTrigger value="write" className="rounded-lg text-xs">
            오늘 일기 쓰기
          </TabsTrigger>
          <TabsTrigger value="archive" className="rounded-lg text-xs">
            지난 일기 보기 ({diaries.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="write" className="mt-4 space-y-4">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="diary-date" className="text-xs">
                날짜
              </Label>
              <Input
                id="diary-date"
                type="date"
                value={diaryDate}
                onChange={(e) => setDiaryDate(e.target.value)}
                required
                className="border-zinc-800 rounded-xl bg-[#fbfaf7] w-44 h-9 text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="diary-content" className="text-xs">
                오늘의 마음 기록
              </Label>
              <Textarea
                id="diary-content"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="오늘 어떤 일이 있었나요? 솔직한 기분을 자유롭게 적어보세요."
                rows={4}
                required
                className="border-zinc-800 rounded-xl bg-[#fbfaf7] text-sm"
              />
            </div>

            {error && <p className="text-xs text-red-600">{error}</p>}

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={saving}
                className="bg-zinc-900 text-white hover:bg-zinc-800 rounded-xl text-xs"
              >
                {saving ? "날씨 판독 중..." : "일기 저장 & 날씨 보기"}
              </Button>
            </div>
          </form>

          {lastResult && (
            <div className="sketch-box-soft p-3.5 flex items-center gap-3">
              <WeatherHeaderIcon weather={lastResult.weather} />
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-bold text-zinc-900">
                    판독된 날씨: {WEATHER_LABEL[lastResult.weather]}
                  </p>
                  {lastResult.isFallback && (
                    <Badge variant="outline" className="border-zinc-400 text-[10px]">
                      AI 판독이 지연되어 임시 날씨로 저장되었습니다
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-zinc-700">{lastResult.comment}</p>
              </div>
            </div>
          )}
        </TabsContent>

        <TabsContent value="archive" className="mt-4">
          {diaries.length === 0 ? (
            <p className="text-center text-xs text-zinc-500 py-10">
              아직 작성된 일기가 없습니다.
            </p>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {diaries.map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border border-zinc-300 bg-[#fbfaf7] p-3 space-y-1.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-zinc-900">{d.diary_date}</span>
                      <Badge variant="outline" className="border-zinc-400 text-[10px]">
                        {WEATHER_LABEL[d.weather]}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2 text-[11px] text-zinc-600 hover:text-zinc-900"
                        onClick={() => {
                          setEditingDiary(d);
                          setEditContent(d.content);
                          setEditDate(d.diary_date);
                          setEditWeather(d.weather);
                          setReanalyzeWeather(false);
                        }}
                      >
                        수정
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 text-zinc-500 hover:text-red-600"
                        onClick={() => handleDelete(d.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  {d.ai_comment && (
                    <p className="text-zinc-600 italic">&ldquo;{d.ai_comment}&rdquo;</p>
                  )}
                  <p className="text-zinc-900 whitespace-pre-wrap">{d.content}</p>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {editingDiary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-md rounded-2xl border-2 border-[#434a39] bg-[#fdfaf0] p-5 text-[#2d3324] shadow-xl space-y-3">
            <h3 className="text-base font-bold">감정 일기 수정</h3>
            <div className="text-xs">
              <label className="mb-1 block font-semibold">날짜</label>
              <input
                type="date"
                value={editDate}
                onChange={(e) => setEditDate(e.target.value)}
                className="w-full rounded-lg border border-zinc-400 bg-white px-2.5 py-1.5"
              />
            </div>
            <div className="text-xs">
              <label className="mb-1 block font-semibold">일기 내용</label>
              <textarea
                rows={4}
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                className="w-full rounded-lg border border-zinc-400 bg-white px-2.5 py-1.5"
              />
            </div>
            <div className="space-y-2 rounded-lg border border-zinc-300 bg-white p-3 text-xs">
              <label className="flex items-center gap-2 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={reanalyzeWeather}
                  onChange={(e) => setReanalyzeWeather(e.target.checked)}
                />
                <span>AI 날씨 다시 분석하기</span>
              </label>
              {!reanalyzeWeather && (
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-zinc-600">수동 날씨:</span>
                  <select
                    value={editWeather}
                    onChange={(e) => setEditWeather(e.target.value as DiaryWeather)}
                    className="rounded border border-zinc-300 bg-[#fbfaf7] px-2 py-1"
                  >
                    <option value="sunny">맑음</option>
                    <option value="cloudy">흐림</option>
                    <option value="rainy">비</option>
                    <option value="foggy">안개</option>
                  </select>
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditingDiary(null)}
                disabled={editSaving}
                className="rounded-lg border border-zinc-400 px-3 py-1.5 text-xs font-semibold"
              >
                취소
              </button>
              <button
                type="button"
                disabled={editSaving || !editContent.trim()}
                onClick={async () => {
                  setEditSaving(true);
                  try {
                    const res = await fetch(`/api/diaries/${editingDiary.id}`, {
                      method: "PATCH",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        content: editContent.trim(),
                        diary_date: editDate,
                        weather: reanalyzeWeather ? undefined : editWeather,
                        reanalyze_weather: reanalyzeWeather,
                      }),
                    });
                    if (res.ok) {
                      const data = await res.json().catch(() => null);
                      setEditingDiary(null);
                      onSaved(data?.diary?.weather ?? editWeather);
                    }
                  } finally {
                    setEditSaving(false);
                  }
                }}
                className="rounded-lg bg-[#4d6b2a] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"
              >
                {editSaving ? "저장 중..." : "저장"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
