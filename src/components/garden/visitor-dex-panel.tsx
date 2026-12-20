"use client";

import { useState } from "react";
import { Lock } from "lucide-react";
import type { GardenVisitor } from "@/lib/types/garden";
import {
  ANIMAL_CATALOG,
  type AnimalAssetSpec,
} from "@/lib/garden/assets";
import { GardenAssetImage } from "@/components/garden/garden-asset-image";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type DexFilter = "all" | "unlocked" | "growth" | "weather" | "reward";

type DexEntry = Omit<AnimalAssetSpec, "visitor_group"> & {
  visitor_group: AnimalAssetSpec["visitor_group"] | "reward";
};

const REWARD_ANIMALS: DexEntry[] = [
  {
    species_code: "pig",
    species_name: "돼지",
    imagePath: "/household%20account%20book/pig.png",
    hint: "가계부에서 저축 목표 금액을 설정하고 100% 달성 시 해금",
    speech: "꿀꿀! 목표 저축액을 달성한 부지런한 정원사에게 찾아왔어요!",
    visitor_group: "reward",
  } as DexEntry,
];

interface VisitorDexPanelProps {
  unlockedVisitors: GardenVisitor[];
  activeSpeciesCodes: Set<string>;
  pigUnlocked?: boolean;
  onGoToGarden: () => void;
}

export function VisitorDexPanel({
  unlockedVisitors,
  activeSpeciesCodes,
  pigUnlocked = false,
  onGoToGarden,
}: VisitorDexPanelProps) {
  const [filter, setFilter] = useState<DexFilter>("all");
  const [selected, setSelected] = useState<DexEntry | null>(null);

  const unlockedMap = new Map(
    unlockedVisitors.filter((v) => v.is_unlocked).map((v) => [v.species_code, v])
  );

  const allEntries: DexEntry[] = [...ANIMAL_CATALOG, ...REWARD_ANIMALS];
  const isEntryUnlocked = (entry: DexEntry) =>
    entry.visitor_group === "reward"
      ? entry.species_code === "pig" && pigUnlocked
      : unlockedMap.has(entry.species_code) || activeSpeciesCodes.has(entry.species_code);

  const totalCount = allEntries.length;
  const unlockedCount = allEntries.filter(isEntryUnlocked).length;
  const progressPct = Math.round((unlockedCount / totalCount) * 100);

  const filteredList = allEntries.filter((a) => {
    const isUnlocked = isEntryUnlocked(a);
    if (filter === "unlocked") return isUnlocked;
    if (filter === "growth") return a.visitor_group === "growth";
    if (filter === "weather") return a.visitor_group === "weather";
    if (filter === "reward") return a.visitor_group === "reward";
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-zinc-900">화원 방문 도감</h2>
          <p className="text-xs text-zinc-500">
            성장과 날씨에 따라 화원을 찾아오는 17종의 작은 친구들입니다.
          </p>
        </div>
        <Badge variant="outline" className="border-zinc-800 text-xs">
          {unlockedCount} / {totalCount} 마리 방문 ({progressPct}%)
        </Badge>
      </div>

      <Progress value={progressPct} className="h-2" />

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { key: "all", label: `전체 (${totalCount})` },
            { key: "unlocked", label: `해금됨 (${unlockedCount})` },
            { key: "growth", label: "성장 조건 (10)" },
            { key: "weather", label: "날씨 전용 (7)" },
            { key: "reward", label: `보상 (${REWARD_ANIMALS.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setFilter(item.key)}
            className={`rounded-full border px-3 py-1 text-[11px] cursor-pointer ${
              filter === item.key
                ? "border-zinc-900 bg-zinc-900 text-white"
                : "border-zinc-300 bg-[#fbfaf7] text-zinc-700"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[360px] overflow-y-auto pr-1">
        {filteredList.map((animal) => {
          const unlockedRow = unlockedMap.get(animal.species_code);
          const isUnlocked = isEntryUnlocked(animal);

          return (
            <button
              key={animal.species_code}
              type="button"
              onClick={() => setSelected(animal)}
              className={`rounded-xl border p-3 flex flex-col items-center text-center gap-1.5 transition cursor-pointer ${
                isUnlocked
                  ? "border-zinc-900 bg-white hover:bg-[#fbfaf7]"
                  : "border-dashed border-zinc-300 bg-[#fbfaf7] hover:border-zinc-600"
              }`}
            >
              <div className={`relative ${isUnlocked ? "" : "opacity-25 grayscale"}`}>
                <GardenAssetImage
                  src={animal.imagePath}
                  alt={animal.species_name}
                  className="w-14 h-14"
                />
                {!isUnlocked && (
                  <Lock className="w-3.5 h-3.5 text-zinc-700 absolute -top-1 -right-1" />
                )}
              </div>

              <div className="flex items-center gap-1">
                <p className="text-xs font-bold text-zinc-900">
                  {isUnlocked ? animal.species_name : "???"}
                </p>
                <Badge variant="outline" className="border-zinc-400 text-[9px] px-1">
                  {animal.visitor_group === "growth"
                    ? "성장"
                    : animal.visitor_group === "weather"
                      ? "날씨"
                      : "보상"}
                </Badge>
              </div>

              <p className="text-[10px] text-zinc-500 line-clamp-2">
                {isUnlocked ? animal.speech : animal.hint}
              </p>

              {unlockedRow?.unlocked_at && (
                <p className="text-[9px] text-zinc-400">
                  {new Date(unlockedRow.unlocked_at).toLocaleDateString("ko-KR")}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {selected && (
        <Dialog open={Boolean(selected)} onOpenChange={() => setSelected(null)}>
          <DialogContent className="sketch-box sm:max-w-sm bg-white text-zinc-900">
            <DialogHeader>
              <DialogTitle>
                {isEntryUnlocked(selected)
                  ? selected.species_name
                  : "아직 만나지 못한 친구"}
              </DialogTitle>
              <DialogDescription className="text-zinc-600">
                {selected.visitor_group === "growth"
                  ? "성장 조건별 방문객"
                  : selected.visitor_group === "weather"
                    ? "날씨 전용 방문객"
                    : "목표 달성 보상"}
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col items-center text-center space-y-3 py-2">
              <div
                className={
                  isEntryUnlocked(selected)
                    ? ""
                    : "opacity-30 grayscale"
                }
              >
                <GardenAssetImage
                  src={selected.imagePath}
                  alt={selected.species_name}
                  className="w-20 h-20"
                />
              </div>
              <p className="text-xs font-medium text-zinc-800">
                해금 조건: {selected.hint}
              </p>
              <p className="text-xs text-zinc-600 italic">
                &ldquo;{selected.speech}&rdquo;
              </p>

              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelected(null)}
                  className="border-zinc-400 rounded-xl text-xs"
                >
                  닫기
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    setSelected(null);
                    onGoToGarden();
                  }}
                  className="bg-zinc-900 text-white hover:bg-zinc-800 rounded-xl text-xs"
                >
                  화원에서 보기
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
