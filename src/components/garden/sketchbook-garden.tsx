"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { Droplets, Settings } from "lucide-react";
import type {
  ActivityLog,
  Diary,
  DiaryWeather,
  GardenVisitor,
  HobbyFlower,
  Ledger,
  LifeGoal,
  SubGoal,
} from "@/lib/types/garden";
import {
  ANIMAL_GROUND_OFFSET_PX,
  TREE_CLEARANCE_PX,
  TREE_ROOT_SINK_PX,
  TREE_SPECIES_LABEL,
  TREE_STAGE_HEIGHT_PX,
  TREE_STAGE_LABELS,
  VISITOR_PLACEMENT_MODE,
  computeGroundAnimalSlots,
  getEligibleAnimals,
  getTreeImagePath,
  getTreeStageByProgress,
  type AnimalAssetSpec,
  type TreeSpeciesKey,
} from "@/lib/garden/assets";
import { FORCE_GROUND_OFFSET_PX } from "@/lib/garden/trim-image";
import { GardenAssetImage } from "@/components/garden/garden-asset-image";
import { GoalHobbySettingsDialog } from "@/components/garden/goal-hobby-settings-dialog";
import { WaterActivityDialog } from "@/components/garden/water-activity-dialog";
import { DiaryPanel } from "@/components/garden/diary-panel";
import { LedgerPanel } from "@/components/garden/ledger-panel";
import { VisitorDexPanel } from "@/components/garden/visitor-dex-panel";
import { GardenSummaryDialog } from "@/components/garden/garden-summary-dialog";
import { TreeTopBirdButton } from "@/components/garden/tree-top-bird-button";
import { FlowerAssetImage } from "@/components/garden/flower-asset-image";
import {
  FLOWER_ROOT_SINK_PX,
  getClampedFlowerHeight,
  getFlowerDisplayHeightPx,
  getFlowerImagePath,
  getFlowerLabel,
  getFlowerStageByProgress,
} from "@/lib/garden/flowers";
import {
  SkyWeatherLayer,
  WEATHER_LABEL,
  WeatherHeaderIcon,
} from "@/components/garden/weather-sky-layer";
import { UserProfilePopover } from "@/components/auth/user-profile-popover";
import { LogoutButton } from "@/components/auth/logout-button";
import { Badge } from "@/components/ui/badge";

export const NOTEBOOK_TABS = [
  { id: "garden", label: "화원" },
  { id: "records", label: "성장 기록" },
  { id: "ledger", label: "가계부" },
  { id: "diary", label: "일기장" },
  { id: "encyclopedia", label: "성장 도감" },
] as const;

type BookTabId = (typeof NOTEBOOK_TABS)[number]["id"];

const WEATHER_TEXT: Record<DiaryWeather, string> = {
  sunny: "맑음 뒤 신선한 바람",
  cloudy: "구름 낀 차분한 하늘",
  rainy: "촉촉한 비가 내리는 날",
  snowy: "하얀 눈이 내리는 날",
  foggy: "옅은 안개가 감도는 날",
};

interface SketchbookGardenProps {
  userId: string;
  lifeGoal: LifeGoal | null;
  subGoals: SubGoal[];
  hobbyFlowers: HobbyFlower[];
  diaries: Diary[];
  unlockedVisitors: GardenVisitor[];
  activityLogs: ActivityLog[];
  ledgers: Ledger[];
}

function AnimalSprite({
  animal,
  debugBounds,
  leftPx,
  scale = 1,
}: {
  animal: AnimalAssetSpec;
  debugBounds: boolean;
  leftPx?: number;
  scale?: number;
}) {
  const [reacting, setReacting] = useState(false);

  function handleTouch() {
    setReacting(true);
    setTimeout(() => setReacting(false), 2200);
  }

  const placementMode = VISITOR_PLACEMENT_MODE[animal.species_code] ?? "ground";
  const fallbackOffset =
    ANIMAL_GROUND_OFFSET_PX[animal.species_code] ??
    FORCE_GROUND_OFFSET_PX[animal.species_code] ??
    0;
  const positionStyle: CSSProperties =
    placementMode === "ground"
      ? ({
          left: leftPx !== undefined ? `${leftPx}px` : `${animal.pos.x}%`,
          bottom: "calc(150px + var(--animal-offset, 0px))",
          "--animal-offset": `${fallbackOffset}px`,
          transform: `translateX(-50%) scale(${scale})`,
          transformOrigin: "bottom center",
        } as CSSProperties)
      : {
          left: `${animal.pos.x}%`,
          top: `${Math.min(48, animal.pos.y)}%`,
        };

  return (
    <div
      style={positionStyle}
      className={`absolute z-20 ${
        placementMode === "sky" ? "-translate-x-1/2 -translate-y-1/2" : ""
      } ${debugBounds ? "border border-dashed border-red-500" : ""}`}
    >
      {reacting && (
        <div className="mb-1 whitespace-nowrap rounded-xl border border-zinc-900 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-900 shadow-xs">
          {animal.speech}
        </div>
      )}
      <button
        type="button"
        onClick={handleTouch}
        title={`${animal.species_name} (클릭해서 인사하기)`}
        className={`block cursor-pointer transition-transform duration-200 ${
          reacting ? "-translate-y-2 scale-105" : "hover:scale-105"
        }`}
      >
        <GardenAssetImage
          src={animal.imagePath}
          alt={animal.species_name}
          className="w-12 h-12 sm:w-14 sm:h-14 object-bottom"
        />
      </button>
    </div>
  );
}

export function SketchbookGarden({
  userId,
  lifeGoal,
  subGoals,
  hobbyFlowers,
  diaries,
  unlockedVisitors,
  activityLogs,
  ledgers,
}: SketchbookGardenProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<BookTabId>(() => {
    if (typeof window !== "undefined") {
      const t = new URLSearchParams(window.location.search).get("tab");
      if (NOTEBOOK_TABS.some((tab) => tab.id === t)) {
        return t as BookTabId;
      }
    }
    return "garden";
  });
  const [turnDirection, setTurnDirection] = useState<"forward" | "backward" | null>(
    null
  );
  const [isTurning, setIsTurning] = useState(false);
  const [previewWeather, setPreviewWeather] = useState<DiaryWeather | null>(null);
  const [debugBounds] = useState(() =>
    typeof window !== "undefined"
      ? new URLSearchParams(window.location.search).get("debugBounds") === "1"
      : false
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [waterOpen, setWaterOpen] = useState(false);
  const [wateringOverlay, setWateringOverlay] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const treeBoxRef = useRef<HTMLDivElement | null>(null);
  const [stageWidth, setStageWidth] = useState(960);
  const [birdPos, setBirdPos] = useState<{ left: number; top: number } | null>(
    null
  );

  function switchTab(nextId: BookTabId) {
    if (nextId === activeTab || isTurning) return;
    const prevIdx = NOTEBOOK_TABS.findIndex((t) => t.id === activeTab);
    const nextIdx = NOTEBOOK_TABS.findIndex((t) => t.id === nextId);
    setTurnDirection(nextIdx >= prevIdx ? "forward" : "backward");
    setIsTurning(true);
    setActiveTab(nextId);

    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("tab", nextId);
      window.history.pushState({}, "", url.toString());
    }

    setTimeout(() => {
      setIsTurning(false);
    }, 320);
  }

  useEffect(() => {
    const onPopState = () => {
      const t = new URLSearchParams(window.location.search).get("tab");
      if (NOTEBOOK_TABS.some((tab) => tab.id === t)) {
        setActiveTab(t as BookTabId);
      } else {
        setActiveTab("garden");
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const diaryWeather: DiaryWeather = diaries[0]?.weather ?? "sunny";
  const currentWeather: DiaryWeather = previewWeather ?? diaryWeather;
  const weatherOrder: DiaryWeather[] = ["sunny", "cloudy", "rainy", "snowy", "foggy"];

  function cyclePreviewWeather() {
    const idx = weatherOrder.indexOf(currentWeather);
    const next = weatherOrder[(idx + 1) % weatherOrder.length];
    setPreviewWeather(next === diaryWeather ? null : next);
  }

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const updateMetrics = () => {
      setStageWidth(stageEl.clientWidth || 960);
      if (treeBoxRef.current) {
        const sRect = stageEl.getBoundingClientRect();
        const tRect = treeBoxRef.current.getBoundingClientRect();
        const birdHeight = 48;
        const left = tRect.left - sRect.left + tRect.width * 0.52;
        const top = Math.max(8, tRect.top - sRect.top - birdHeight * 0.65);
        setBirdPos({ left, top });
      }
    };

    updateMetrics();
    const observer = new ResizeObserver(updateMetrics);
    observer.observe(stageEl);
    if (treeBoxRef.current) observer.observe(treeBoxRef.current);
    window.addEventListener("resize", updateMetrics);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateMetrics);
    };
  }, [activeTab, lifeGoal?.growth_stage, isTurning]);

  const lifeGoalTitle = lifeGoal?.title ?? null;
  const treeSpecies = lifeGoal?.tree_species ?? "oak";
  const treeProgress = lifeGoal?.progress ?? 0;
  // 실제로 시간/노력을 기록해 자라난 취미 꽃만 카운트
  const flowerCount = hobbyFlowers.filter((f) => f.logged_minutes > 0).length;
  const totalHours = lifeGoal ? lifeGoal.logged_minutes / 60 : 0;

  const hasLifeGoal = Boolean(lifeGoalTitle);
  const treeStage = getTreeStageByProgress(treeProgress);
  const treeImagePath = getTreeImagePath(treeSpecies, treeProgress);
  const speciesLabel =
    TREE_SPECIES_LABEL[
      (treeSpecies in TREE_SPECIES_LABEL ? treeSpecies : "oak") as TreeSpeciesKey
    ];

  const eligibleAnimals = getEligibleAnimals({
    hasLifeGoal,
    treeStage,
    flowerCount,
    currentWeather,
  });

  const skyAnimals = eligibleAnimals.filter(
    (a) => (VISITOR_PLACEMENT_MODE[a.species_code] ?? "ground") === "sky"
  );
  const groundAnimals = eligibleAnimals.filter(
    (a) => (VISITOR_PLACEMENT_MODE[a.species_code] ?? "ground") === "ground"
  );
  const groundPlacements = computeGroundAnimalSlots(
    groundAnimals,
    stageWidth,
    TREE_CLEARANCE_PX[treeStage]
  );

  const unlockedSet = new Set(
    unlockedVisitors.filter((v) => v.is_unlocked).map((v) => v.species_code)
  );
  eligibleAnimals.forEach((a) => unlockedSet.add(a.species_code));

  const totalLedgerExpense = ledgers
    .filter((l) => l.flow_type === "expense")
    .reduce((s, l) => s + l.amount, 0);

  return (
    <div className="min-h-screen w-full bg-[#f4f2ed] p-3 sm:p-6 flex items-center justify-center">
      {/* 스케치북 전체 프레임 + 종이 넘어가는 모션 */}
      <div className="animate-page-turn relative flex w-full max-w-6xl min-h-[680px] bg-white border-2 border-zinc-900 rounded-r-2xl rounded-l-md shadow-[6px_6px_0px_#18181b]">
        {/* 좌측 스프링 바인딩 */}
        <div
          className="w-8 sm:w-10 shrink-0 border-r border-zinc-300 bg-[#fbfaf7] flex flex-col items-center justify-evenly py-6 select-none"
          aria-hidden="true"
        >
          {Array.from({ length: 14 }).map((_, idx) => (
            <div
              key={idx}
              className="w-5 h-2.5 rounded-full border-2 border-zinc-800 bg-white -ml-3 shadow-2xs"
            />
          ))}
        </div>

        {/* 메인 종이 영역 */}
        <div className="flex-1 flex flex-col justify-between bg-white min-w-0">
          {/* 상단 헤더 */}
          <header className="border-b border-zinc-900 px-5 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900">
                  나의 비밀 화원
                </h1>
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="text-zinc-900"
                  aria-hidden="true"
                >
                  <path d="M12 21V11" />
                  <path d="M12 13c0-4 3-7 7-7 0 4-3 7-7 7Z" />
                  <path d="M12 15c0-4-3-7-7-7 0 4 3 7 7 7Z" />
                  <path d="M7 21h10" />
                </svg>
              </div>
              <p className="text-xs text-zinc-500">나의 성장 기록</p>
            </div>

            {/* 중앙: 구름/해 일기 쓰기 + 오늘의 날씨 + 수동 미리보기 토글 */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => switchTab("diary")}
                className="flex items-center gap-2 text-left hover:opacity-75 transition cursor-pointer"
              >
                <div className="text-right text-[11px] leading-tight text-zinc-600">
                  <p>{currentWeather === "sunny" ? "해를 눌러" : "구름을 눌러"}</p>
                  <p>일기 쓰기 ⌄</p>
                </div>
                <WeatherHeaderIcon weather={currentWeather} />
              </button>

              <button
                type="button"
                onClick={cyclePreviewWeather}
                title="클릭하여 하늘 날씨 미리보기 전환"
                className="text-left text-xs leading-snug rounded-xl border border-zinc-300 bg-[#fbfaf7] px-3 py-1 hover:border-zinc-800 transition cursor-pointer"
              >
                <p className="text-zinc-500 text-[10px]">
                  {previewWeather ? "수동 미리보기" : "오늘의 날씨 (일기)"}
                </p>
                <p className="font-bold text-zinc-900">
                  {WEATHER_TEXT[currentWeather]} ({WEATHER_LABEL[currentWeather]})
                </p>
              </button>
            </div>

            {/* 우측: 프로필 & 로그아웃 */}
            <div className="flex items-center gap-2">
              <UserProfilePopover />
              <LogoutButton />
            </div>
          </header>

          {/* 중앙 컨텐츠 (종이 넘기기 모션 적용) */}
          <main
            key={activeTab}
            className={`flex-1 flex flex-col justify-between px-5 sm:px-10 py-6 ${
              isTurning ? "overflow-hidden" : "overflow-visible"
            } ${
              turnDirection === "forward"
                ? "animate-turn-forward"
                : turnDirection === "backward"
                ? "animate-turn-backward"
                : ""
            }`}
          >
            {activeTab === "garden" && (
              <div
                ref={stageRef}
                className="relative w-full h-[540px]"
              >
                {/* 하늘 날씨 연출 레이어 (pointer-events: none) */}
                <SkyWeatherLayer weather={currentWeather} />

                {/* 나무 꼭대기 작은 새: garden-stage 직하위에 bounding box 기준으로 배치 */}
                {birdPos && (
                  <TreeTopBirdButton
                    onClick={() => setSummaryOpen(true)}
                    style={{
                      left: `${birdPos.left}px`,
                      top: `${birdPos.top}px`,
                      transform: "translateX(-50%)",
                    }}
                  />
                )}

                {/* 물주기 연출 오버레이 (public/motion.png, pointer-events: none) */}
                {wateringOverlay && (
                  <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center animate-water-fade">
                    <div className="flex flex-col items-center rounded-2xl border border-zinc-900 bg-white/90 px-6 py-4 shadow-sm">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src="/motion.png"
                        alt="물주기 연출"
                        className="w-28 h-28 object-contain mix-blend-multiply animate-water-tilt"
                      />
                      <div className="flex gap-2 mt-1 text-sky-600 text-xs">
                        <span className="animate-water-drop">💧</span>
                        <span className="animate-water-drop">💧</span>
                      </div>
                      <p className="mt-1 text-xs font-bold text-zinc-900">
                        화원에 물을 주었어요!
                      </p>
                    </div>
                  </div>
                )}

                {/* 날아다니는 곤충 (sky) */}
                {skyAnimals.map((animal) => (
                  <AnimalSprite
                    key={animal.species_code}
                    animal={animal}
                    debugBounds={debugBounds}
                  />
                ))}

                {/* 지면 고정 동물 (ground): 좌/우 가용 구간 무겹침 슬롯 배분 */}
                {groundPlacements.map(({ animal, leftPx, scale }) => (
                  <AnimalSprite
                    key={animal.species_code}
                    animal={animal}
                    debugBounds={debugBounds}
                    leftPx={leftPx}
                    scale={scale}
                  />
                ))}

                {/* 취미 꽃 (public/flower/): 지면선 아래 뿌리 고정 + 나무보다 작은 스케일 */}
                {hobbyFlowers.map((flower, idx) => {
                  const fStage = getFlowerStageByProgress(flower.progress);
                  const fHeight = getClampedFlowerHeight(
                    fStage,
                    TREE_STAGE_HEIGHT_PX[treeStage]
                  );
                  const fSink = FLOWER_ROOT_SINK_PX[fStage];
                  const isLeft = idx % 2 === 0;
                  const offsetStep = Math.floor(idx / 2) * 58;
                  const leftPercent = isLeft
                    ? Math.max(8, 36 - offsetStep * 0.12)
                    : Math.min(92, 64 + offsetStep * 0.12);

                  return (
                    <div
                      key={flower.id}
                      style={{
                        left: `${leftPercent}%`,
                        bottom: `calc(150px + ${fSink}px)`,
                        height: `${fHeight}px`,
                      }}
                      title={`${flower.title} (${getFlowerLabel(flower.flower_type)} · ${flower.progress}%)`}
                      className="absolute -translate-x-1/2 z-[8] flex items-end justify-center [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)]"
                    >
                      <FlowerAssetImage
                        src={getFlowerImagePath(flower.flower_type, flower.progress)}
                        alt={flower.title}
                        className="h-full w-auto object-contain object-bottom"
                      />
                    </div>
                  );
                })}

                {/* 취미 꽃 (public/flower/, 지면선 기준 음수 오프셋, 나무보다 작은 스케일) */}
                {hobbyFlowers.map((flower, idx) => {
                  const fStage = getFlowerStageByProgress(flower.progress);
                  const fHeight = getFlowerDisplayHeightPx(
                    fStage,
                    TREE_STAGE_HEIGHT_PX[treeStage]
                  );
                  const fSink = FLOWER_ROOT_SINK_PX[fStage];
                  const sideOffset = idx % 2 === 0 ? -1 : 1;
                  const stepIndex = Math.floor(idx / 2);
                  const leftPercent = 50 + sideOffset * (16 + stepIndex * 7);

                  return (
                    <div
                      key={flower.id}
                      style={{
                        left: `${leftPercent}%`,
                        bottom: `calc(150px + ${fSink}px)`,
                        height: `${fHeight}px`,
                      }}
                      title={`${flower.title} (${flower.progress}%)`}
                      className="absolute -translate-x-1/2 z-[6] flex items-end pointer-events-none [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)]"
                    >
                      <GardenAssetImage
                        src={getFlowerImagePath(flower.flower_type, flower.progress)}
                        alt={flower.title}
                        className="h-full w-auto object-contain object-bottom"
                        fallbackLabel={flower.title}
                      />
                    </div>
                  );
                })}

                {/* 인생 목표 나무: 뿌리가 지면선 아래로 박히도록 음수 오프셋 적용 */}
                <div
                  style={
                    {
                      bottom: "calc(150px + var(--tree-offset, 0px))",
                      "--tree-offset": `${TREE_ROOT_SINK_PX[treeStage]}px`,
                    } as CSSProperties
                  }
                  className={`absolute left-1/2 -translate-x-1/2 z-[5] flex flex-col items-center pointer-events-none [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)] ${
                    debugBounds ? "border border-dashed border-blue-500" : ""
                  }`}
                >
                  <div
                    ref={treeBoxRef}
                    style={{
                      height: `${TREE_STAGE_HEIGHT_PX[treeStage]}px`,
                    }}
                    className="relative inline-flex items-end justify-center"
                  >
                    <GardenAssetImage
                      src={treeImagePath}
                      alt={`${speciesLabel} ${TREE_STAGE_LABELS[treeStage]}`}
                      className="h-full w-auto object-contain object-bottom"
                      fallbackLabel={`${speciesLabel} (${TREE_STAGE_LABELS[treeStage]})`}
                    />
                  </div>
                </div>

                {/* 화원 지면선 (ground-line): bottom: 150px 고정 (나무 뿌리보다 위 레이어) */}
                <div
                  className={`absolute inset-x-0 bottom-[150px] h-[2px] bg-neutral-900 z-10 ${
                    debugBounds ? "ring-1 ring-red-500" : ""
                  }`}
                >
                  {debugBounds && (
                    <span className="absolute right-2 -top-5 text-[10px] text-red-600 bg-white px-1">
                      ground-line (bottom: 150px)
                    </span>
                  )}
                </div>

                {/* 지면선 아래 영역: 개미굴 라벨 + 나무 상태 배지 + 인생 목표 팻말 (뿌리와 겹치지 않게 하단 슬롯 분리) */}
                <div
                  style={{ top: "calc(100% - 150px + 54px)" }}
                  className="absolute inset-x-0 z-20 flex flex-col items-center gap-2 px-2"
                >
                  <button
                    type="button"
                    onClick={() => switchTab("ledger")}
                    className="text-[11px] text-zinc-500 hover:text-zinc-900 cursor-pointer"
                  >
                    개미굴 · 저장 자원 {ledgers.length}건 ({totalLedgerExpense.toLocaleString("ko-KR")}원)
                  </button>

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Badge
                      variant="outline"
                      className="border-zinc-800 bg-[#fbfaf7] text-zinc-900"
                    >
                      {speciesLabel} · {TREE_STAGE_LABELS[treeStage]}
                    </Badge>
                    <Badge variant="outline" className="border-zinc-400 text-zinc-700">
                      달성률 {treeProgress}%
                    </Badge>
                  </div>

                  <div className="rounded-xl border-2 border-zinc-900 bg-white px-5 py-2 text-center shadow-[2px_2px_0px_#18181b]">
                    <p className="text-[11px] font-bold text-zinc-500">인생 목표</p>
                    <p className="text-sm font-bold text-zinc-900">
                      {lifeGoalTitle ?? "아직 목표가 없습니다 · 첫 나무를 심어보세요"}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === "records" && (() => {
              const totalMinutes = activityLogs.reduce((s, l) => s + l.minutes, 0);
              const totalAmount = activityLogs.reduce(
                (s, l) => s + (l.detected_amount ?? 0),
                0
              );
              return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-zinc-900">
                      나의 성장 기록
                    </h2>
                    <p className="text-xs text-zinc-500">
                      언제, 어떤 목표와 취미에 얼마나 노력했는지 한눈에 모아봅니다.
                    </p>
                  </div>
                  <Badge variant="outline" className="border-zinc-800 text-xs">
                    총 {activityLogs.length}회 · {Math.floor(totalMinutes / 60)}시간{" "}
                    {totalMinutes % 60}분 · {totalAmount.toLocaleString("ko-KR")}원
                  </Badge>
                </div>

                {activityLogs.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-zinc-300 bg-[#fbfaf7] py-12 text-center text-xs text-zinc-500">
                    아직 기록된 노력이 없습니다. 하단의 &lsquo;목표 기록하고
                    물주기&rsquo;로 첫 기록을 남겨보세요.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {activityLogs.map((log) => {
                      const targetTitle =
                        log.target_type === "sub_goal"
                          ? subGoals.find((g) => g.id === log.target_id)?.title ??
                            "세부 목표"
                          : hobbyFlowers.find((f) => f.id === log.target_id)
                              ?.title ?? "취미 꽃";
                      const amt = log.detected_amount ?? 0;
                      const valueLabel =
                        log.minutes > 0 && amt > 0
                          ? `+${log.minutes}분 · ${amt.toLocaleString("ko-KR")}원`
                          : amt > 0
                          ? `${amt.toLocaleString("ko-KR")}원`
                          : `+${log.minutes}분`;

                      return (
                        <div
                          key={log.id}
                          className="rounded-xl border border-zinc-300 bg-[#fbfaf7] px-3.5 py-2.5 flex items-start justify-between gap-3 text-xs"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-zinc-500">
                                {new Date(log.logged_at).toLocaleDateString(
                                  "ko-KR"
                                )}
                              </span>
                              <Badge
                                variant="outline"
                                className="border-zinc-400 text-[10px]"
                              >
                                {log.target_type === "sub_goal"
                                  ? "세부 목표"
                                  : "취미 꽃"}
                              </Badge>
                              <span className="font-bold text-zinc-900">
                                {targetTitle}
                              </span>
                              {amt > 0 && (
                                <button
                                  type="button"
                                  onClick={() => switchTab("ledger")}
                                  className="rounded-full border border-zinc-800 bg-white px-2 py-0.5 text-[10px] text-zinc-900 hover:bg-zinc-100 cursor-pointer"
                                >
                                  가계부 연동
                                </button>
                              )}
                            </div>
                            {log.note && (
                              <p className="text-zinc-700">{log.note}</p>
                            )}
                          </div>
                          <span className="font-bold text-zinc-900 shrink-0">
                            {valueLabel}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              );
            })()}

            {activeTab === "encyclopedia" && (
              <VisitorDexPanel
                unlockedVisitors={unlockedVisitors}
                activeSpeciesCodes={
                  new Set(eligibleAnimals.map((a) => a.species_code))
                }
                onGoToGarden={() => switchTab("garden")}
              />
            )}

            {activeTab === "diary" && (
              <DiaryPanel
                userId={userId}
                diaries={diaries}
                onSaved={() => {
                  setPreviewWeather(null);
                  router.refresh();
                }}
              />
            )}

            {activeTab === "ledger" && (
              <LedgerPanel
                ledgers={ledgers}
                lifeGoal={lifeGoal}
                subGoals={subGoals}
                hobbyFlowers={hobbyFlowers}
                onUpdated={() => router.refresh()}
              />
            )}
          </main>

          {/* 하단 상태바 & 액션 버튼 */}
          <footer className="border-t border-zinc-200 px-5 sm:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3 bg-[#fbfaf7]/60">
            <p className="text-xs text-zinc-600">
              총 노력 시간:{" "}
              <span className="font-bold text-zinc-900">
                {totalHours.toFixed(1)}시간
              </span>{" "}
              · 방문한 친구들:{" "}
              <span className="font-bold text-zinc-900">
                {eligibleAnimals.length}마리
              </span>
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-900 bg-white px-4 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>목표 · 취미 설정</span>
              </button>
              <button
                type="button"
                onClick={() => setWaterOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-900 bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 cursor-pointer"
              >
                <Droplets className="h-3.5 w-3.5" />
                <span>목표 기록하고 물주기</span>
              </button>
            </div>
          </footer>
        </div>

        {/* 우측 세로 인덱스 탭 (모든 탭 동일 높이/비율) */}
        <aside className="hidden sm:flex flex-col gap-2 pt-24 -mr-[34px] z-10">
          {NOTEBOOK_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                disabled={isTurning}
                className={`w-9 h-[76px] flex items-center justify-center rounded-r-xl border-2 border-l-0 border-zinc-900 text-xs font-semibold tracking-wider [writing-mode:vertical-rl] transition cursor-pointer ${
                  isActive
                    ? "bg-zinc-900 text-white shadow-[2px_2px_0px_#18181b]"
                    : "bg-white text-zinc-800 hover:bg-zinc-100"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </aside>
      </div>

      {settingsOpen && (
        <GoalHobbySettingsDialog
          open={settingsOpen}
          onOpenChange={setSettingsOpen}
          userId={userId}
          lifeGoal={lifeGoal}
          subGoals={subGoals}
          hobbyFlowers={hobbyFlowers}
          onSaved={() => router.refresh()}
        />
      )}

      {waterOpen && (
        <WaterActivityDialog
          open={waterOpen}
          onOpenChange={setWaterOpen}
          userId={userId}
          lifeGoal={lifeGoal}
          subGoals={subGoals}
          hobbyFlowers={hobbyFlowers}
          onOpenSettings={() => setSettingsOpen(true)}
          onSaved={() => {
            setWateringOverlay(true);
            router.refresh();
            setTimeout(() => {
              setWateringOverlay(false);
            }, 2300);
          }}
        />
      )}
      {summaryOpen && (
        <GardenSummaryDialog
          open={summaryOpen}
          onOpenChange={setSummaryOpen}
          lifeGoal={lifeGoal}
          subGoals={subGoals}
          hobbyFlowers={hobbyFlowers}
          unlockedCount={unlockedVisitors.filter((v) => v.is_unlocked).length}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}
    </div>
  );
}
