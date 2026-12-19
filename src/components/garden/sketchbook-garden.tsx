"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { Droplets, History, Settings, ShoppingBag, Sprout } from "lucide-react";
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
import {
  GrowthCelebrationDialog,
  type GrowthCelebrationItem,
} from "@/components/garden/growth-celebration-dialog";
import { GrowthLogDialog } from "@/components/garden/growth-log-dialog";
import {
  MailboxDialog,
  type FutureLetter,
} from "@/components/garden/mailbox-dialog";
import { LetterArrivalOverlay } from "@/components/garden/letter-arrival-overlay";
import {
  QuizShopDialog,
  type OwnedShopAnimal,
} from "@/components/garden/quiz-shop-dialog";
import { SHOP_ANIMALS } from "@/lib/garden/shop-catalog";
import { createClient } from "@/lib/supabase/client";
import { TreeTopBirdButton } from "@/components/garden/tree-top-bird-button";
import {
  computeGardenPlacement,
  DEFAULT_GARDEN_LAYOUT_PRESET,
  GROUND_LINE_BOTTOM_PX,
  mergeGardenLayoutPreset,
  normalizeAssetKey,
  resolveAssetLayout,
  resolveFlowerStageLayout,
  resolveTreeStageLayout,
  type GardenLayoutPreset,
} from "@/lib/garden/layout-presets";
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
  assetLayout,
}: {
  animal: AnimalAssetSpec;
  debugBounds: boolean;
  leftPx?: number;
  scale?: number;
  assetLayout?: { offsetX: number; rootSinkPx: number; scale: number; zIndex: number };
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
  const effOffsetX = assetLayout?.offsetX ?? 0;
  const effRootSink = assetLayout?.rootSinkPx ?? fallbackOffset;
  const effScale = scale * (assetLayout?.scale ?? 1);
  const effZIndex = assetLayout?.zIndex ?? 20;

  const positionStyle: CSSProperties =
    placementMode === "ground"
      ? computeGardenPlacement({
          baseLeftPercent: 50,
          offsetX: effOffsetX,
          rootSinkPx: effRootSink,
          scale: assetLayout?.scale ?? scale,
          zIndex: effZIndex,
        })
      : {
          left: `calc(${animal.pos.x}% + ${effOffsetX}px)`,
          top: `calc(${Math.min(48, animal.pos.y)}% - ${effRootSink}px)`,
          transform: `translate(-50%, -50%) scale(${effScale})`,
          zIndex: effZIndex,
        };

  const activePositionStyle = reacting
    ? { ...positionStyle, zIndex: 999 }
    : positionStyle;

  return (
    <div
      style={activePositionStyle}
      className={`absolute ${debugBounds ? "border border-dashed border-red-500" : ""}`}
    >
      {reacting && (
        <div className="relative z-[999] mb-1 whitespace-nowrap rounded-xl border border-zinc-900 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-900 shadow-xs">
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
  const [activeTab, setActiveTab] = useState<BookTabId>("garden");

  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (NOTEBOOK_TABS.some((tab) => tab.id === t)) {
      setActiveTab(t as BookTabId);
    }
  }, []);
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
  const [growthLogOpen, setGrowthLogOpen] = useState(false);
  const [mailboxOpen, setMailboxOpen] = useState(false);
  const [letters, setLetters] = useState<FutureLetter[]>([]);
  const [isGuestUser, setIsGuestUser] = useState(false);
  const [arrivalQueue, setArrivalQueue] = useState<FutureLetter[]>([]);
  const [quizShopOpen, setQuizShopOpen] = useState(false);
  const [wallet, setWallet] = useState({ leaves: 0, branches: 0 });
  const [ownedShopAnimals, setOwnedShopAnimals] = useState<OwnedShopAnimal[]>(
    []
  );
  const localToday = new Date().toLocaleDateString("en-CA");
  const [celebrationQueue, setCelebrationQueue] = useState<
    GrowthCelebrationItem[]
  >([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [waterFeedbackTarget, setWaterFeedbackTarget] = useState<{
    type: "tree" | "flower";
    flowerId?: string;
  } | null>(null);
  const [plantFeedbackFlowerId, setPlantFeedbackFlowerId] = useState<
    string | null
  >(null);
  const [plantedCongrats, setPlantedCongrats] = useState<{
    title: string;
    flowerType: string;
  } | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  };

  const initializedCelebrationRef = useRef(false);
  const prevTreeStageRef = useRef<number>(1);
  const prevFlowerStagesRef = useRef<Map<string, number>>(new Map());
  const prevPlantedIdsRef = useRef<Set<string>>(new Set());
  const stageRef = useRef<HTMLDivElement | null>(null);
  const treeBoxRef = useRef<HTMLDivElement | null>(null);
  const [stageWidth, setStageWidth] = useState(960);
  const [birdPos, setBirdPos] = useState<{ left: number; top: number } | null>(
    null
  );
  const [layoutPreset, setLayoutPreset] = useState<GardenLayoutPreset>(
    DEFAULT_GARDEN_LAYOUT_PRESET
  );
  const [previewSlotX, setPreviewSlotX] = useState<number>(24);
  const [plantingId, setPlantingId] = useState<string | null>(null);
  const [locallyPlantedMap, setLocallyPlantedMap] = useState<Record<string, number>>({});
  const [signKeyword, setSignKeyword] = useState<string>("");
  const previewDragRef = useRef<{ startX: number; origSlotX: number } | null>(null);
  const [isDecorateMode, setIsDecorateMode] = useState(false);
  const [hoveredFlowerId, setHoveredFlowerId] = useState<string | null>(null);
  const [tappedFlowerId, setTappedFlowerId] = useState<string | null>(null);
  const [reactingShopAnimalId, setReactingShopAnimalId] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (isDecorateMode) {
      setHoveredFlowerId(null);
      setTappedFlowerId(null);
    }
  }, [isDecorateMode]);

  useEffect(() => {
    if (!tappedFlowerId) return;
    const handleOutsidePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-flower-tooltip-trigger]")) return;
      setTappedFlowerId(null);
    };
    document.addEventListener("pointerdown", handleOutsidePointerDown);
    return () => document.removeEventListener("pointerdown", handleOutsidePointerDown);
  }, [tappedFlowerId]);
  const [draftSlotXMap, setDraftSlotXMap] = useState<Record<string, number>>({});
  const [savingDecorate, setSavingDecorate] = useState(false);
  const decorateDragRef = useRef<{ flowerId: string; startX: number; origSlotX: number } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/garden/layout", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.preset) return;
        setLayoutPreset(mergeGardenLayoutPreset(data.preset));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleConfirmPlant(flower: HobbyFlower) {
    if (plantingId) return;
    setPlantingId(flower.id);
    try {
      const supabase = createClient();
      const finalSlotX = Math.max(8, Math.min(92, Number(previewSlotX.toFixed(1))));
      const { error } = await supabase
        .from("hobby_flowers")
        .update({
          is_planted: true,
          planted_at: new Date().toISOString(),
          slot_x: finalSlotX,
        })
        .eq("id", flower.id);
      if (error) {
        showToast(`꽃 심기 실패: ${error.message}`);
        return;
      }
      setLocallyPlantedMap((prev) => ({ ...prev, [flower.id]: finalSlotX }));
      setPlantFeedbackFlowerId(flower.id);
      showToast("화원에 새 씨앗을 심었어요");
      window.setTimeout(() => setPlantFeedbackFlowerId(null), 850);
      router.refresh();
    } finally {
      setPlantingId(null);
    }
  }

  function clampFlowerSlotX(candidatePercent: number, otherXs: number[]): number {
    let x = Math.max(2, Math.min(98, candidatePercent));
    // sign.png 팻말(38%) 영역(33%~43%) 회피
    if (x > 33 && x < 43) {
      x = x < 38 ? 33 : 43;
    }
    // 중앙 인생 목표 나무 안전거리(43%~57%) 회피
    if (x > 43 && x < 57) {
      x = x < 50 ? 43 : 57;
    }
    // 다중 꽃 최소 간격(5%) 보정
    const minGap = 5;
    for (const ox of otherXs) {
      if (Math.abs(x - ox) < minGap) {
        x = x >= ox ? Math.min(98, ox + minGap) : Math.max(2, ox - minGap);
      }
    }
    return Number(x.toFixed(1));
  }

  function enterDecorateMode() {
    const planted = hobbyFlowers.filter((f) => f.is_planted === true);
    const initial: Record<string, number> = {};
    planted.forEach((f, idx) => {
      const isLeft = idx % 2 === 0;
      const offsetStep = Math.floor(idx / 2) * 58;
      const def = isLeft
        ? Math.max(8, 36 - offsetStep * 0.12)
        : Math.min(92, 64 + offsetStep * 0.12);
      initial[f.id] =
        typeof f.slot_x === "number" && Number.isFinite(f.slot_x)
          ? Math.max(8, Math.min(92, f.slot_x))
          : def;
    });
    setDraftSlotXMap(initial);
    setIsDecorateMode(true);
  }

  function cancelDecorateMode() {
    setDraftSlotXMap({});
    setIsDecorateMode(false);
  }

  function resetDecorateToDefault() {
    const planted = hobbyFlowers.filter((f) => f.is_planted === true);
    const next: Record<string, number> = {};
    planted.forEach((f, idx) => {
      const isLeft = idx % 2 === 0;
      const offsetStep = Math.floor(idx / 2) * 58;
      next[f.id] = isLeft
        ? Math.max(8, 36 - offsetStep * 0.12)
        : Math.min(92, 64 + offsetStep * 0.12);
    });
    setDraftSlotXMap(next);
  }

  async function saveDecorateMode() {
    if (savingDecorate) return;
    setSavingDecorate(true);
    try {
      const supabase = createClient();
      const entries = Object.entries(draftSlotXMap);
      await Promise.all(
        entries.map(([id, sx]) =>
          supabase
            .from("hobby_flowers")
            .update({ slot_x: Number(sx.toFixed(1)) })
            .eq("id", id)
        )
      );
      setIsDecorateMode(false);
      setDraftSlotXMap({});
      showToast("꽃 배치를 저장했어요");
      router.refresh();
    } catch {
      showToast("배치 저장에 실패했습니다.");
    } finally {
      setSavingDecorate(false);
    }
  }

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
    let active = true;
    fetch("/api/letters")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const fetched: FutureLetter[] = Array.isArray(data?.letters)
          ? data.letters
          : [];
        setLetters(fetched);
        setIsGuestUser(Boolean(data?.isGuest));
        const arrived = fetched
          .filter((l) => !l.is_opened && l.deliver_on <= localToday)
          .sort((a, b) => a.deliver_on.localeCompare(b.deliver_on));
        if (arrived.length > 0) {
          setArrivalQueue(arrived);
        }
      })
      .catch(() => {
        // 무시
      });
    fetch("/api/shop")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.wallet) setWallet(data.wallet);
        if (Array.isArray(data?.ownedAnimals)) {
          setOwnedShopAnimals(data.ownedAnimals);
        }
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [localToday]);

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
    let active = true;
    fetch("/api/letters")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const fetched: FutureLetter[] = Array.isArray(data?.letters)
          ? data.letters
          : [];
        setLetters(fetched);
        setIsGuestUser(Boolean(data?.isGuest));
        const arrived = fetched
          .filter((l) => !l.is_opened && l.deliver_on <= localToday)
          .sort((a, b) => a.deliver_on.localeCompare(b.deliver_on));
        if (arrived.length > 0) {
          setArrivalQueue(arrived);
        }
      })
      .catch(() => {
        // 무시
      });
    fetch("/api/shop")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.wallet) setWallet(data.wallet);
        if (Array.isArray(data?.ownedAnimals)) {
          setOwnedShopAnimals(data.ownedAnimals);
        }
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [localToday]);

  useEffect(() => {
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const updateMetrics = () => {
      setStageWidth(stageEl.clientWidth || 960);
      if (treeBoxRef.current) {
        const sRect = stageEl.getBoundingClientRect();
        const tRect = treeBoxRef.current.getBoundingClientRect();
        const birdHeight = 48;
        const left = tRect.left - sRect.left + tRect.width * 0.5;
        const top = Math.max(4, tRect.top - sRect.top - birdHeight + 8);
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
  }, [activeTab, lifeGoal?.progress, isTurning]);

  const lifeGoalTitle = lifeGoal?.title ?? null;
  const treeSpecies = lifeGoal?.tree_species ?? "oak";
  const treeProgress = lifeGoal?.progress ?? 0;
  // 실제로 시간/노력을 기록해 자라난 취미 꽃만 카운트
  useEffect(() => {
    const raw = (lifeGoalTitle ?? "").trim();
    if (!raw) {
      setSignKeyword("목표설정");
      return;
    }
    const fallback = Array.from(
      raw
        .replace(/(하기|되기|만들기|완성하기|성공하기|달성하기|배우기|읽기|쓰기)$/g, "")
        .replace(/[은는이가을를에의로와과도만]+$/g, "")
        .replace(/\s+/g, "") || raw.replace(/\s+/g, "")
    )
      .slice(0, 6)
      .join("");
    setSignKeyword(fallback);

    const cacheKey = `sg_sign_kw_${userId}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as { title?: string; keyword?: string };
        if (parsed.title === raw && parsed.keyword) {
          setSignKeyword(parsed.keyword);
          return;
        }
      }
    } catch {}

    let active = true;
    fetch("/api/goals/summarize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: raw }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data?.keyword) return;
        setSignKeyword(data.keyword);
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ title: raw, keyword: data.keyword }));
        } catch {}
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lifeGoalTitle, userId]);

  const effectiveFlowers = hobbyFlowers.map((f) =>
    typeof locallyPlantedMap[f.id] === "number"
      ? { ...f, is_planted: true, slot_x: locallyPlantedMap[f.id] }
      : f
  );
  const flowerCount = effectiveFlowers.filter(
    (f) => f.is_planted === true && f.logged_minutes > 0
  ).length;
  const pendingFlower = effectiveFlowers.find((f) => f.is_planted !== true) ?? null;
  const totalHours = lifeGoal ? lifeGoal.logged_minutes / 60 : 0;

  const hasLifeGoal = Boolean(lifeGoalTitle);
  const treeStage = getTreeStageByProgress(treeProgress);

  useEffect(() => {
    let active = true;
    fetch("/api/letters")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const fetched: FutureLetter[] = Array.isArray(data?.letters)
          ? data.letters
          : [];
        setLetters(fetched);
        setIsGuestUser(Boolean(data?.isGuest));
        const arrived = fetched
          .filter((l) => !l.is_opened && l.deliver_on <= localToday)
          .sort((a, b) => a.deliver_on.localeCompare(b.deliver_on));
        if (arrived.length > 0) {
          setArrivalQueue(arrived);
        }
      })
      .catch(() => {
        // 무시
      });
    fetch("/api/shop")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.wallet) setWallet(data.wallet);
        if (Array.isArray(data?.ownedAnimals)) {
          setOwnedShopAnimals(data.ownedAnimals);
        }
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, [localToday]);

  useEffect(() => {
    const getFlowerStageNum = (f: HobbyFlower) => {
      const pct =
        (f.logged_minutes / Math.max(1, (f.target_hours || 20) * 60)) * 100;
      if (pct >= 100) return 3;
      if (pct >= 50) return 2;
      return 1;
    };

    const planted = hobbyFlowers.filter(
      (f) => (f as HobbyFlower & { is_planted?: boolean }).is_planted !== false
    );
    const plantedIds = new Set(planted.map((f) => f.id));

    if (!initializedCelebrationRef.current) {
      initializedCelebrationRef.current = true;
      prevTreeStageRef.current = treeStage;
      const map = new Map<string, number>();
      planted.forEach((f) => map.set(f.id, getFlowerStageNum(f)));
      prevFlowerStagesRef.current = map;
      prevPlantedIdsRef.current = plantedIds;

      const treeKey = `sg_celebrated_tree_stage_${userId}`;
      if (!localStorage.getItem(treeKey)) {
        localStorage.setItem(treeKey, String(treeStage));
      }
      planted.forEach((f) => {
        const fKey = `sg_celebrated_flower_stage_${f.id}`;
        if (!localStorage.getItem(fKey)) {
          localStorage.setItem(fKey, String(getFlowerStageNum(f)));
        }
      });
      return;
    }

    // 1. 새로 심은 꽃 감지 (is_planted: false -> true)
    for (const f of planted) {
      if (!prevPlantedIdsRef.current.has(f.id)) {
        setPlantFeedbackFlowerId(f.id);
        showToast("화원에 새 씨앗을 심었어요");
        window.setTimeout(() => setPlantFeedbackFlowerId(null), 850);
        break;
      }
    }
    prevPlantedIdsRef.current = plantedIds;

    // 2. 단계 상승 감지 (나무 먼저 -> 꽃 순서로 큐 적재)
    const newItems: GrowthCelebrationItem[] = [];
    const prevTree = prevTreeStageRef.current;
    if (treeStage > prevTree) {
      const treeKey = `sg_celebrated_tree_stage_${userId}`;
      const lastCelebrated = Number(localStorage.getItem(treeKey) || "1");
      if (treeStage > lastCelebrated) {
        localStorage.setItem(treeKey, String(treeStage));
        const treeAmount = ledgers
          .filter((l) => l.flow_type === "expense")
          .reduce((s, l) => s + l.amount, 0);
        newItems.push({
          id: `tree-${treeStage}`,
          kind: "tree",
          title: lifeGoalTitle || "인생 목표 나무",
          prevStage: prevTree,
          nextStage: treeStage,
          totalMinutes: lifeGoal?.logged_minutes ?? 0,
          totalAmount: treeAmount,
          treeSpecies: (treeSpecies as TreeSpeciesKey) || "oak",
        });
      }
    }
    prevTreeStageRef.current = treeStage;

    const nextFlowerMap = new Map<string, number>();
    for (const f of planted) {
      const nextStage = getFlowerStageNum(f);
      nextFlowerMap.set(f.id, nextStage);
      const prevStage = prevFlowerStagesRef.current.get(f.id) ?? 1;
      if (nextStage > prevStage) {
        const fKey = `sg_celebrated_flower_stage_${f.id}`;
        const lastCelebrated = Number(localStorage.getItem(fKey) || "1");
        if (nextStage > lastCelebrated) {
          localStorage.setItem(fKey, String(nextStage));
          newItems.push({
            id: `flower-${f.id}-${nextStage}`,
            kind: "flower",
            title: f.title,
            prevStage,
            nextStage,
            totalMinutes: f.logged_minutes,
            totalAmount: 0,
            flowerType: f.flower_type,
            flowerProgress: f.progress,
          });
        }
      }
    }
    prevFlowerStagesRef.current = nextFlowerMap;

    if (newItems.length > 0) {
      setCelebrationQueue((prev) => [...prev, ...newItems]);
    }
  }, [treeStage, hobbyFlowers, userId, lifeGoalTitle, lifeGoal, treeSpecies, ledgers]);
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
      <div className="sketchbook-landscape-fit relative flex w-full max-w-6xl min-h-[680px]">
        {/* 실제 스프링 노트 5장 물리적 스택 엣지 (고정 프레임 내부 클리핑) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-r-2xl rounded-l-md"
        >
          {/* 앞장 스택 (현재 페이지보다 뒤에 있는 남은 장수만큼 오른쪽/아래 단차) */}
          {Array.from({
            length: Math.max(
              0,
              NOTEBOOK_TABS.length - 1 - NOTEBOOK_TABS.findIndex((t) => t.id === activeTab)
            ),
          }).map((_, i) => (
            <div
              key={`stack-right-${i}`}
              style={{
                right: `${(i + 1) * 3}px`,
                bottom: `${(i + 1) * 2}px`,
              }}
              className="absolute inset-y-1 left-2 rounded-r-2xl border-r border-b border-zinc-400/70 bg-[#f6f4ee]"
            />
          ))}
        </div>

        <div className="animate-page-turn boil-frame relative flex w-full max-w-6xl min-h-[680px] [perspective:1600px] bg-white rounded-r-2xl rounded-l-md shadow-[6px_6px_0px_#18181b]">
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
        <div
          className={`flex-1 flex flex-col justify-between bg-white min-w-0 ${
            isTurning ? "overflow-hidden" : "overflow-visible"
          }`}
        >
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

                {/* 작은 새(little bird): 독립 에셋 배치 */}
                {(() => {
                  const birdLayout = resolveAssetLayout(layoutPreset, "little_bird", "little_bird");
                  return (
                    <TreeTopBirdButton
                      onClick={() => {
                        if (!isDecorateMode) setSummaryOpen(true);
                      }}
                      style={{
                        ...computeGardenPlacement({
                          baseLeftPercent: 50,
                          offsetX: birdLayout.offsetX,
                          rootSinkPx: birdLayout.rootSinkPx,
                          scale: birdLayout.scale,
                          zIndex: birdLayout.zIndex,
                        }),
                        pointerEvents: isDecorateMode ? "none" : undefined,
                      }}
                    />
                  );
                })()}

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
                    assetLayout={resolveAssetLayout(layoutPreset, animal.species_code, "animal")}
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
                    assetLayout={resolveAssetLayout(layoutPreset, animal.species_code, "animal")}
                  />
                ))}

                {/* 취미 꽃 (public/flower/): is_planted === true인 꽃만 노출, 전역 상하·크기 + 개인 slot_x 합성 */}
                {effectiveFlowers
                  .filter((flower) => flower.is_planted === true)
                  .map((flower, idx) => {
                  const fStage = getFlowerStageByProgress(flower.progress);
                  const fStageNum = fStage as 1 | 2 | 3;
                  const fLayout = resolveFlowerStageLayout(layoutPreset, fStageNum, flower.flower_type);
                  const fHeight = getClampedFlowerHeight(
                    fStage,
                    TREE_STAGE_HEIGHT_PX[treeStage]
                  );
                  const fSink = fLayout.rootSinkPx ?? FLOWER_ROOT_SINK_PX[fStage];
                  const isLeft = idx % 2 === 0;
                  const offsetStep = Math.floor(idx / 2) * 58;
                  const defaultLeftPercent = isLeft
                    ? Math.max(8, 36 - offsetStep * 0.12)
                    : Math.min(92, 64 + offsetStep * 0.12);
                  const baseLeftPercent =
                    typeof flower.slot_x === "number" && Number.isFinite(flower.slot_x)
                      ? Math.max(2, Math.min(98, flower.slot_x))
                      : defaultLeftPercent;
                  const leftPercent =
                    isDecorateMode && typeof draftSlotXMap[flower.id] === "number"
                      ? draftSlotXMap[flower.id]
                      : baseLeftPercent;

                  const isTooltipOpen =
                    !isDecorateMode &&
                    (hoveredFlowerId === flower.id || tappedFlowerId === flower.id);
                  const tooltipAlignClass =
                    leftPercent < 18
                      ? "left-0 translate-x-0"
                      : leftPercent > 82
                      ? "right-0 translate-x-0"
                      : "left-1/2 -translate-x-1/2";

                  return (
                    <div key={flower.id} className="contents">
                    <div
                      data-flower-tooltip-trigger={flower.id}
                      tabIndex={isDecorateMode ? undefined : 0}
                      onMouseEnter={
                        isDecorateMode ? undefined : () => setHoveredFlowerId(flower.id)
                      }
                      onMouseLeave={
                        isDecorateMode
                          ? undefined
                          : () =>
                              setHoveredFlowerId((prev) =>
                                prev === flower.id ? null : prev
                              )
                      }
                      onFocus={
                        isDecorateMode ? undefined : () => setHoveredFlowerId(flower.id)
                      }
                      onBlur={
                        isDecorateMode
                          ? undefined
                          : () =>
                              setHoveredFlowerId((prev) =>
                                prev === flower.id ? null : prev
                              )
                      }
                      onClick={
                        isDecorateMode
                          ? undefined
                          : (e) => {
                              e.stopPropagation();
                              setTappedFlowerId((prev) =>
                                prev === flower.id ? null : flower.id
                              );
                            }
                      }
                      onPointerDown={
                        isDecorateMode
                          ? (e) => {
                              e.currentTarget.setPointerCapture(e.pointerId);
                              decorateDragRef.current = {
                                flowerId: flower.id,
                                startX: e.clientX,
                                origSlotX: leftPercent,
                              };
                            }
                          : undefined
                      }
                      onPointerMove={
                        isDecorateMode
                          ? (e) => {
                              if (
                                !decorateDragRef.current ||
                                decorateDragRef.current.flowerId !== flower.id ||
                                !stageRef.current
                              ) {
                                return;
                              }
                              const w = stageRef.current.clientWidth || 960;
                              const dxPercent =
                                ((e.clientX - decorateDragRef.current.startX) / w) * 100;
                              const otherXs = Object.entries(draftSlotXMap)
                                .filter(([id]) => id !== flower.id)
                                .map(([, val]) => val);
                              const nextX = clampFlowerSlotX(
                                decorateDragRef.current.origSlotX + dxPercent,
                                otherXs
                              );
                              setDraftSlotXMap((prev) => ({ ...prev, [flower.id]: nextX }));
                            }
                          : undefined
                      }
                      onPointerUp={
                        isDecorateMode
                          ? (e) => {
                              if (decorateDragRef.current?.flowerId === flower.id) {
                                e.currentTarget.releasePointerCapture(e.pointerId);
                                decorateDragRef.current = null;
                              }
                            }
                          : undefined
                      }
                      style={{
                        left: `${leftPercent}%`,
                        bottom: `calc(150px + ${fSink}px)`,
                        height: `${fHeight}px`,
                        transform: `translateX(-50%) scale(${fLayout.scale})`,
                        transformOrigin: "bottom center",
                      }}
                      title={`${flower.title} (${getFlowerLabel(flower.flower_type)} · ${flower.progress}%)`}
                      className={`absolute z-[8] flex items-end justify-center [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)] ${
                        isDecorateMode
                          ? "cursor-ew-resize ring-2 ring-dashed ring-zinc-900/70 rounded select-none"
                          : ""
                      }`}
                    >
                      <FlowerAssetImage
                        src={getFlowerImagePath(flower.flower_type, flower.progress)}
                        alt={flower.title}
                        className="h-full w-auto object-contain object-bottom"
                      />
                      {waterFeedbackTarget?.type === "flower" &&
                        waterFeedbackTarget.flowerId === flower.id && (
                          <div className="animate-water-drop-fade pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 flex items-center justify-center rounded-full border border-zinc-900 bg-white p-1 shadow-[1px_1px_0px_#18181b]">
                            <Droplets className="h-3.5 w-3.5 text-zinc-900" />
                          </div>
                        )}
                      {plantFeedbackFlowerId === flower.id && (
                        <div className="animate-plant-pop pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 flex items-center gap-0.5 rounded-full border border-zinc-900 bg-white px-1.5 py-0.5 shadow-[1px_1px_0px_#18181b]">
                          <Sprout className="h-3.5 w-3.5 text-zinc-900" />
                          <span className="text-[10px] font-bold text-zinc-900">
                            톡!
                          </span>
                        </div>
                      )}
                    </div>
                    {isTooltipOpen && (
                      <div
                        role="tooltip"
                        style={{
                          left: `${leftPercent}%`,
                          bottom: `calc(150px + ${fSink + fHeight * fLayout.scale + 10}px)`,
                        }}
                        className="pointer-events-none absolute z-[60] -translate-x-1/2"
                      >
                        <div
                          className={`relative min-w-[136px] max-w-[180px] rounded-xl border border-zinc-900 bg-[#fbfaf7] px-2.5 py-2 text-left shadow-[2px_2px_0px_#18181b] ${tooltipAlignClass}`}
                        >
                          <p className="text-[10px] font-medium text-zinc-500 leading-tight">
                            {getFlowerLabel(flower.flower_type)}
                          </p>
                          <p className="mt-0.5 truncate text-xs font-bold text-zinc-900 leading-tight">
                            {flower.title}
                          </p>
                          <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] font-semibold text-zinc-700">
                            <span>달성률</span>
                            <span className="tabular-nums">{flower.progress}%</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full border border-zinc-900/70 bg-white">
                            <div
                              className="h-full bg-zinc-900 transition-all"
                              style={{ width: `${Math.max(0, Math.min(100, flower.progress))}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                    </div>
                  );
                })}

                {/* 우체통 오브젝트 (public/mailbox.png) */}
                {(() => {
                  const mbLayout = resolveAssetLayout(layoutPreset, "mailbox", "mailbox");
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isDecorateMode) setMailboxOpen(true);
                      }}
                      title="비밀 화원 우체통"
                      style={{
                        ...computeGardenPlacement({
                          baseLeftPercent: 50,
                          offsetX: mbLayout.offsetX,
                          rootSinkPx: mbLayout.rootSinkPx,
                          scale: mbLayout.scale,
                          zIndex: mbLayout.zIndex,
                        }),
                        pointerEvents: isDecorateMode ? "none" : undefined,
                      }}
                      className="absolute cursor-pointer transition-transform hover:scale-105 focus:outline-none"
                    >
                  <img
                    src="/mailbox.png"
                    alt="비밀 화원 우체통"
                    className="h-[68px] w-auto object-contain"
                  />
                  {arrivalQueue.length > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full border border-zinc-900 bg-white px-1 text-[10px] font-bold text-zinc-900 shadow-[1px_1px_0px_#18181b]">
                      {arrivalQueue.length}
                    </span>
                  )}
                </button>
                  );
                })()}

                {/* 개미굴 오브젝트 (/animals/ant hill.png, 클릭 시 가계부 탭 이동) */}
                {(() => {
                  const antLayout = resolveAssetLayout(layoutPreset, "ant_hill", "ant_hill");
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isDecorateMode) switchTab("ledger");
                      }}
                      title={`개미굴 · 저장 자원 ${ledgers.length}건 (${totalLedgerExpense.toLocaleString("ko-KR")}원)`}
                      style={{
                        ...computeGardenPlacement({
                          baseLeftPercent: 50,
                          offsetX: antLayout.offsetX,
                          rootSinkPx: antLayout.rootSinkPx,
                          scale: antLayout.scale,
                          zIndex: antLayout.zIndex,
                        }),
                        pointerEvents: isDecorateMode ? "none" : undefined,
                      }}
                      className="absolute cursor-pointer transition-transform hover:scale-105 focus:outline-none"
                    >
                  <img
                    src="/animals/ant%20hill.png"
                    alt="개미굴"
                    className="h-[54px] w-auto object-contain"
                  />
                </button>
                  );
                })()}

                {/* 상점 입양 동물 (지면선 위 배치) */}
                {ownedShopAnimals
                  .filter((a) => a.is_equipped !== false)
                  .map((owned) => {
                    const spec = SHOP_ANIMALS.find(
                      (s) =>
                        normalizeAssetKey(s.code) ===
                        normalizeAssetKey(owned.animal_code)
                    );
                    if (!spec) return null;
                    const shopLayout = resolveAssetLayout(layoutPreset, spec.code, "cost_animal");
                    const isShopReacting = reactingShopAnimalId === owned.id;
                    const shopSpeechMap: Record<string, string> = {
                      cat: "야옹~ 오늘도 같이 쉬어가자!",
                      dog: "멍멍! 오늘 목표도 응원해!",
                      "nine-tailed fox": "여우의 행운이 함께할 거야!",
                      unicorn: "반짝이는 꿈이 곧 이루어질 거야!",
                    };
                    const shopSpeech =
                      shopSpeechMap[normalizeAssetKey(spec.code)] ??
                      `${spec.name}이(가) 반갑게 인사해요!`;
                    const shopPlacement = computeGardenPlacement({
                      baseLeftPercent: 50,
                      offsetX: shopLayout.offsetX,
                      rootSinkPx: shopLayout.rootSinkPx,
                      scale: shopLayout.scale,
                      zIndex: isShopReacting ? 999 : shopLayout.zIndex,
                    });

                    return (
                      <div
                        key={owned.id}
                        style={shopPlacement}
                        className={`absolute ${isDecorateMode ? "pointer-events-none" : ""}`}
                        title={`${spec.name} (클릭해서 인사하기)`}
                      >
                        {isShopReacting && (
                          <div className="relative z-[999] mb-1 whitespace-nowrap rounded-xl border border-zinc-900 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-900 shadow-xs">
                            {shopSpeech}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            if (isDecorateMode) return;
                            setReactingShopAnimalId(owned.id);
                            window.setTimeout(() => {
                              setReactingShopAnimalId((prev) =>
                                prev === owned.id ? null : prev
                              );
                            }, 1800);
                          }}
                          className={`block cursor-pointer transition-transform duration-200 ${
                            isShopReacting ? "-translate-y-2 scale-105" : "hover:scale-105"
                          }`}
                        >
                          <img
                            src={spec.imagePath}
                            alt={spec.name}
                            className="h-16 w-auto object-contain"
                          />
                        </button>
                      </div>
                    );
                  })}

                {/* 인생 목표 팻말 오브젝트 (/sign.png) */}
                {(() => {
                  const signLayout = resolveAssetLayout(layoutPreset, "sign", "sign");
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        if (!isDecorateMode) setSummaryOpen(true);
                      }}
                      title={lifeGoalTitle ?? "인생 목표"}
                      style={{
                        ...computeGardenPlacement({
                          baseLeftPercent: 50,
                          offsetX: signLayout.offsetX,
                          rootSinkPx: signLayout.rootSinkPx,
                          scale: signLayout.scale,
                          zIndex: signLayout.zIndex,
                        }),
                        pointerEvents: isDecorateMode ? "none" : undefined,
                      }}
                      className="absolute cursor-pointer transition-transform hover:scale-105 focus:outline-none"
                    >
                  <div className="relative flex items-center justify-center">
                    <img
                      src="/sign.png"
                      alt="인생 목표 팻말"
                      className="h-[88px] w-auto object-contain"
                    />
                    <div className="pointer-events-none absolute inset-x-3 top-[14%] bottom-[34%] flex items-center justify-center text-center">
                      <span
                        className="whitespace-nowrap font-bold text-zinc-900 leading-none text-[12px]"
                      >
                        {Array.from(signKeyword || "목표설정").slice(0, 4).join("")}
                      </span>
                    </div>
                  </div>
                </button>
                  );
                })()}

                {/* 인생 목표 나무: 뿌리가 지면선 아래로 박히도록 음수 오프셋 적용 */}
                <div
                  style={(() => {
                    const tLayout = resolveTreeStageLayout(layoutPreset, treeStage, treeSpecies);
                    return computeGardenPlacement({
                      baseLeftPercent: 50,
                      offsetX: tLayout.offsetX,
                      rootSinkPx: tLayout.rootSinkPx,
                      scale: tLayout.scale,
                      zIndex: 2,
                    }) as CSSProperties;
                  })()}
                  className={`absolute flex flex-col items-center pointer-events-none [mask-image:linear-gradient(to_bottom,black_82%,transparent_100%)] ${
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
                      autoTrim={false}
                      className="h-full w-auto object-contain object-bottom"
                      fallbackLabel={`${speciesLabel} (${TREE_STAGE_LABELS[treeStage]})`}
                    />
                  </div>
                </div>

                {/* 화원 지면선 (ground-line): 이용자 화면에서는 10px 아래로 조정 */}
                <div
                  style={{ bottom: `${GROUND_LINE_BOTTOM_PX - 10}px` }}
                  className={`boil-line absolute inset-x-0 h-[2px] bg-neutral-900 z-[1] ${
                    debugBounds ? "ring-1 ring-red-500" : ""
                  }`}
                >
                  {debugBounds && (
                    <span className="absolute right-2 -top-5 text-[10px] text-red-600 bg-white px-1">
                      ground-line (bottom: 150px)
                    </span>
                  )}
                </div>

                {/* 하단 안전 구역: 꾸미기 모드 활성화 시 배치 저장/취소/기본 배치 되돌리기 */}
                {isDecorateMode && (
                  <div className="absolute bottom-3 right-3 z-20 flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={resetDecorateToDefault}
                      className="rounded-full border border-zinc-900 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-100"
                    >
                      기본 배치로 되돌리기
                    </button>
                    <button
                      type="button"
                      onClick={cancelDecorateMode}
                      className="rounded-full border border-zinc-900 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-800 hover:bg-zinc-100"
                    >
                      취소
                    </button>
                    <button
                      type="button"
                      disabled={savingDecorate}
                      onClick={saveDecorateMode}
                      className="rounded-full border border-zinc-900 bg-zinc-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
                    >
                      {savingDecorate ? "저장 중..." : "배치 저장"}
                    </button>
                  </div>
                )}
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
                onClick={() => setQuizShopOpen(true)}
                className="boil-button inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <ShoppingBag className="h-3.5 w-3.5" />
                <span>퀴즈 · 상점</span>
              </button>
              {!isDecorateMode && (
                <button
                  type="button"
                  onClick={enterDecorateMode}
                  className="boil-button inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-100 cursor-pointer"
                >
                  <span>꾸미기 모드</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setGrowthLogOpen(true)}
                className="boil-button inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <History className="h-3.5 w-3.5" />
                <span>성장 로그</span>
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="boil-button inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-100 cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5" />
                <span>목표 · 취미 설정</span>
              </button>
              <button
                type="button"
                onClick={() => setWaterOpen(true)}
                className="boil-button inline-flex items-center gap-1.5 rounded-full bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 cursor-pointer"
              >
                <Droplets className="h-3.5 w-3.5" />
                <span>목표 기록하고 물주기</span>
              </button>
            </div>
          </footer>
        </div>

        {/* 우측 세로 인덱스 탭 (현재 페이지 기준 앞/뒷장 단차 반영) */}
        <aside className="hidden sm:flex flex-col gap-2 pt-24 -mr-[34px] z-10">
          {NOTEBOOK_TABS.map((tab, idx) => {
            const activeIdx = NOTEBOOK_TABS.findIndex((t) => t.id === activeTab);
            const isActive = idx === activeIdx;
            const isPassed = idx < activeIdx;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                disabled={isTurning}
                className={`w-9 h-[76px] flex items-center justify-center rounded-r-xl border-2 border-l-0 border-zinc-900 text-xs font-semibold tracking-wider [writing-mode:vertical-rl] transition-all cursor-pointer ${
                  isActive
                    ? "bg-zinc-900 text-white shadow-[2px_2px_0px_#18181b] translate-x-0 z-20"
                    : isPassed
                      ? "bg-[#f3f1eb] text-zinc-600 hover:bg-zinc-100 -translate-x-1 z-10"
                      : "bg-white text-zinc-800 hover:bg-zinc-100 translate-x-0.5 z-10"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </aside>
      </div>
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
          onFlowerPlanted={(info) => setPlantedCongrats(info)}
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
          onSaved={(info) => {
            setWateringOverlay(true);
            if (info) {
              setWaterFeedbackTarget({
                type: info.targetType,
                flowerId: info.flowerId,
              });
              showToast(
                info.targetType === "flower"
                  ? `${info.flowerName ?? "취미 꽃"}에 물을 주었어요`
                  : "인생 목표 나무에 물을 주었어요"
              );
              window.setTimeout(() => setWaterFeedbackTarget(null), 1200);
            }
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

      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full border-2 border-zinc-900 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 shadow-[3px_3px_0px_#18181b]">
          {toastMessage}
        </div>
      )}

      <GrowthCelebrationDialog
        item={celebrationQueue[0] ?? null}
        remainingCount={Math.max(0, celebrationQueue.length - 1)}
        onConfirm={() => setCelebrationQueue((prev) => prev.slice(1))}
        onOpenGrowthLog={() => {
          setCelebrationQueue([]);
          setGrowthLogOpen(true);
        }}
      />

      {plantedCongrats && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="취미 꽃 심기 축하"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-black/35 px-4 backdrop-blur-[1px]"
          onClick={() => setPlantedCongrats(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border-2 border-zinc-900 bg-[#fbfaf7] p-6 text-center shadow-[6px_6px_0px_#18181b]"
          >
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border-2 border-zinc-900 bg-white">
              <Sprout className="h-6 w-6 text-zinc-900" />
            </div>
            <p className="text-xs font-semibold text-zinc-500">
              {getFlowerLabel(plantedCongrats.flowerType)}
            </p>
            <h3 className="mt-1 text-lg font-bold text-zinc-900">
              새 취미 꽃을 심었어요!
            </h3>
            <p className="mt-2 text-sm text-zinc-700">
              <span className="font-bold text-zinc-900">
                &ldquo;{plantedCongrats.title}&rdquo;
              </span>{" "}
              씨앗이 화원에 자리 잡았습니다.
            </p>
            <button
              type="button"
              onClick={() => setPlantedCongrats(null)}
              className="mt-5 w-full rounded-xl border-2 border-zinc-900 bg-zinc-900 py-2 text-sm font-bold text-white transition hover:bg-zinc-800 cursor-pointer"
            >
              화원에서 확인하기
            </button>
          </div>
        </div>
      )}

      {growthLogOpen && (
        <GrowthLogDialog
          open={growthLogOpen}
          onOpenChange={setGrowthLogOpen}
          lifeGoalTitle={lifeGoalTitle ?? "인생 목표 나무"}
          lifeGoalTargetHours={lifeGoal?.target_hours ?? 100}
          hobbyFlowers={hobbyFlowers}
          activityLogs={activityLogs}
          ledgers={ledgers}
        />
      )}

      {mailboxOpen && (
        <MailboxDialog
          open={mailboxOpen}
          onOpenChange={setMailboxOpen}
          letters={letters}
          isGuest={isGuestUser}
          localToday={localToday}
          onLetterSent={(newLetter) => {
            setLetters((prev) => [newLetter, ...prev]);
          }}
        />
      )}

      {quizShopOpen && (
        <QuizShopDialog
          open={quizShopOpen}
          onOpenChange={setQuizShopOpen}
          localToday={localToday}
          wallet={wallet}
          ownedAnimals={ownedShopAnimals}
          isGuest={isGuestUser}
          onWalletChange={setWallet}
          onOwnedAnimalsChange={setOwnedShopAnimals}
        />
      )}

      <LetterArrivalOverlay
        letter={arrivalQueue[0] ?? null}
        remainingCount={Math.max(0, arrivalQueue.length - 1)}
        onCloseAndMarkOpened={async (letterId) => {
          await fetch("/api/letters", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ id: letterId }),
          }).catch(() => null);
          const nowIso = new Date().toISOString();
          setLetters((prev) =>
            prev.map((l) =>
              l.id === letterId ? { ...l, is_opened: true, opened_at: nowIso } : l
            )
          );
          setArrivalQueue((prev) => prev.slice(1));
        }}
      />
    </div>
  );
}
