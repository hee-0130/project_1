"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Eye,
  EyeOff,
  Layers,
  Lock,
  Plus,
  RotateCcw,
  Save,
  Search,
  SlidersHorizontal,
  Unlock,
  X,
} from "lucide-react";
import {
  computeGardenPlacement,
  DEFAULT_ASSET_LAYOUT,
  DEFAULT_GARDEN_LAYOUT_PRESET,
  GARDEN_STAGE_HEIGHT_PX,
  GARDEN_STAGE_WIDTH_PX,
  GROUND_LINE_BOTTOM_PX,
  resolveAssetLayout,
  resolveFlowerStageLayout,
  resolveTreeStageLayout,
  normalizeAssetKey,
  type CollectedGardenAsset,
  type GardenLayoutPreset,
} from "@/lib/garden/layout-presets";
import {
  TREE_SPECIES_FOLDER,
  TREE_SPECIES_LABEL,
  TREE_STAGE_FILENAMES,
  TREE_STAGE_HEIGHT_PX,
  type TreeSpeciesKey,
} from "@/lib/garden/assets";
import type { GrowthStage } from "@/lib/types/garden";

type FilterCategory = "all" | "flora" | "animals" | "reward_animals" | "props";

function classifyAssetCategory(kind: CollectedGardenAsset["kind"]): Exclude<FilterCategory, "all"> {
  if (kind === "mailbox" || kind === "sign" || kind === "ant_hill") return "props";
  if (kind === "reward_animal") return "reward_animals";
  return "animals";
}
type SelectionTarget =
  | { type: "asset"; key: string }
  | { type: "tree"; species: string; stage: GrowthStage }
  | { type: "flower"; species: string; stage: 1 | 2 | 3 };

const FLOWER_STAGE_FILENAMES: Record<1 | 2 | 3, string> = {
  1: "Sprout.png",
  2: "Bud.png",
  3: "Full bloom.png",
};

export function AdminGardenEditor() {
  const [isOpen, setIsOpen] = useState(false);
  const [preset, setPreset] = useState<GardenLayoutPreset>(DEFAULT_GARDEN_LAYOUT_PRESET);
  const [assets, setAssets] = useState<CollectedGardenAsset[]>([]);
  const [treeSpeciesList, setTreeSpeciesList] = useState<string[]>([
    "oak",
    "cherry",
    "pine",
    "apple",
    "zelkova",
  ]);
  const [flowerSpeciesList, setFlowerSpeciesList] = useState<string[]>([
    "Daisy",
    "Lavender",
    "Morning glory",
    "Rose",
    "Sunflower",
    "Tulip",
  ]);

  const [filter, setFilter] = useState<FilterCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selection, setSelection] = useState<SelectionTarget>({
    type: "asset",
    key: "mailbox",
  });
  const [batchApplyStage, setBatchApplyStage] = useState(true);
  const [showTreeRef, setShowTreeRef] = useState(false);
  const [showFlowerRef, setShowFlowerRef] = useState(false);
  const [hiddenIds, setHiddenIds] = useState<Record<string, boolean>>({});
  const [lockedIds, setLockedIds] = useState<Record<string, boolean>>({});
  const [brokenImageKeys, setBrokenImageKeys] = useState<Record<string, boolean>>({});
  const [viewMode, setViewMode] = useState<"fit" | "full">("fit");
  const viewScale = viewMode === "fit" ? 0.68 : 1;

  const [newReservedKey, setNewReservedKey] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    origOffsetX: number;
    origRootSinkPx: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/garden-layout", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.preset) setPreset(data.preset);
        if (Array.isArray(data?.assets)) setAssets(data.assets);
        if (Array.isArray(data?.treeSpecies) && data.treeSpecies.length > 0) {
          setTreeSpeciesList(data.treeSpecies);
        }
        if (Array.isArray(data?.flowerSpecies) && data.flowerSpecies.length > 0) {
          setFlowerSpeciesList(data.flowerSpecies);
        }
      })
      .catch(() => {
        if (active) setStatusMsg("프리셋을 불러오지 못했습니다.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const items: Array<{
      id: string;
      label: string;
      badge: string;
      category: Exclude<FilterCategory, "all">;
      target: SelectionTarget;
    }> = [];

    for (const a of assets) {
      const category = classifyAssetCategory(a.kind);
      const badge =
        category === "props"
          ? "소품"
          : a.kind === "reward_animal"
          ? "보상동물"
          : a.kind === "cost_animal"
          ? "과금동물"
          : "동물/새";
      items.push({
        id: `asset:${a.key}`,
        label: a.label,
        badge,
        category,
        target: { type: "asset", key: a.key },
      });
    }

    for (const sp of treeSpeciesList) {
      const spLabel = TREE_SPECIES_LABEL[sp as TreeSpeciesKey] ?? sp;
      for (const st of [1, 2, 3, 4, 5] as const) {
        items.push({
          id: `tree:${sp}:${st}`,
          label: `${spLabel} (${sp}) · ${st}단계`,
          badge: "나무",
          category: "flora",
          target: { type: "tree", species: sp, stage: st },
        });
      }
    }

    for (const sp of flowerSpeciesList) {
      for (const st of [1, 2, 3] as const) {
        items.push({
          id: `flower:${sp}:${st}`,
          label: `${sp} · ${st}단계`,
          badge: "꽃",
          category: "flora",
          target: { type: "flower", species: sp, stage: st },
        });
      }
    }

    return items.filter((item) => {
      if (filter !== "all" && item.category !== filter) return false;
      if (q && !item.label.toLowerCase().includes(q) && !item.id.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [assets, treeSpeciesList, flowerSpeciesList, filter, searchQuery]);

  const selectedAsset =
    selection.type === "asset"
      ? assets.find((a) => a.key === selection.key) ?? assets[0]
      : null;

  const currentAssetLayout = selectedAsset
    ? resolveAssetLayout(preset, selectedAsset.key, selectedAsset.kind)
    : { ...DEFAULT_ASSET_LAYOUT, kind: "animal" as const };

  const currentTreeLayout =
    selection.type === "tree"
      ? batchApplyStage
        ? resolveTreeStageLayout(preset, selection.stage)
        : resolveTreeStageLayout(preset, selection.stage, selection.species)
      : resolveTreeStageLayout(preset, 3);

  const currentFlowerLayout =
    selection.type === "flower"
      ? batchApplyStage
        ? resolveFlowerStageLayout(preset, selection.stage)
        : resolveFlowerStageLayout(preset, selection.stage, selection.species)
      : resolveFlowerStageLayout(preset, 3);

  function updateSelectedValues(patch: {
    offsetX?: number;
    rootSinkPx?: number;
    scale?: number;
    zIndex?: number;
    lockOffsetX?: boolean;
  }) {
    if (selection.type === "asset" && selectedAsset) {
      setPreset((prev) => ({
        ...prev,
        assets: {
          ...prev.assets,
          [selectedAsset.key]: {
            ...resolveAssetLayout(prev, selectedAsset.key, selectedAsset.kind),
            ...patch,
          },
        },
      }));
      return;
    }

    if (selection.type === "tree") {
      setPreset((prev) => {
        if (batchApplyStage) {
          return {
            ...prev,
            treeStages: {
              ...prev.treeStages,
              [selection.stage]: {
                ...prev.treeStages[selection.stage],
                ...patch,
              },
            },
          };
        }
        const ovKey = `${selection.species}:${selection.stage}`;
        return {
          ...prev,
          overrides: {
            ...prev.overrides,
            tree: {
              ...(prev.overrides.tree ?? {}),
              [ovKey]: {
                ...(prev.overrides.tree?.[ovKey] ?? {}),
                ...patch,
              },
            },
          },
        };
      });
      return;
    }

    if (selection.type === "flower") {
      // 꽃은 좌우 offsetX 저장/적용 금지
      const flowerPatch: { rootSinkPx?: number; scale?: number } = {};
      if (typeof patch.rootSinkPx === "number") flowerPatch.rootSinkPx = patch.rootSinkPx;
      if (typeof patch.scale === "number") flowerPatch.scale = patch.scale;

      setPreset((prev) => {
        if (batchApplyStage) {
          return {
            ...prev,
            flowerStages: {
              ...prev.flowerStages,
              [selection.stage]: {
                ...prev.flowerStages[selection.stage],
                ...flowerPatch,
              },
            },
          };
        }
        const ovKey = `${selection.species}:${selection.stage}`;
        return {
          ...prev,
          overrides: {
            ...prev.overrides,
            flower: {
              ...(prev.overrides.flower ?? {}),
              [ovKey]: {
                ...(prev.overrides.flower?.[ovKey] ?? {}),
                ...flowerPatch,
              },
            },
          },
        };
      });
    }
  }

  function handlePointerDown(e: React.PointerEvent) {
    e.currentTarget.setPointerCapture(e.pointerId);
    if (selection.type === "asset") {
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origOffsetX: currentAssetLayout.offsetX,
        origRootSinkPx: currentAssetLayout.rootSinkPx,
      };
    } else if (selection.type === "tree") {
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origOffsetX: currentTreeLayout.offsetX,
        origRootSinkPx: currentTreeLayout.rootSinkPx,
      };
    } else {
      dragRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        origOffsetX: 0,
        origRootSinkPx: currentFlowerLayout.rootSinkPx,
      };
    }
  }

  function handlePointerMove(e: React.PointerEvent) {
    if (!dragRef.current) return;
    const dx = Math.round((e.clientX - dragRef.current.startX) / viewScale);
    const dy = Math.round((e.clientY - dragRef.current.startY) / viewScale);
    const nextRootSink = Math.max(-300, Math.min(350, dragRef.current.origRootSinkPx - dy));

    if (selection.type === "flower" || isOffsetXLocked) {
      // 꽃이거나 좌우 고정 상태면 좌우 드래그 잠금
      updateSelectedValues({ rootSinkPx: nextRootSink });
    } else {
      const nextOffsetX = Math.max(-800, Math.min(800, dragRef.current.origOffsetX + dx));
      updateSelectedValues({ offsetX: nextOffsetX, rootSinkPx: nextRootSink });
    }
  }

  function handlePointerUp(e: React.PointerEvent) {
    if (dragRef.current) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      dragRef.current = null;
    }
  }

  function handleAddReservedCostAnimal() {
    const cleaned = newReservedKey
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "_")
      .replace(/[^a-z0-9_-]/g, "");
    if (!cleaned) return;
    if (!assets.some((a) => a.key === cleaned)) {
      const newItem: CollectedGardenAsset = {
        key: cleaned,
        label: `${cleaned} (예약 과금 동물)`,
        imagePath: "/cost_animals/cat.png",
        kind: "cost_animal",
        isReserved: true,
      };
      setAssets((prev) => [...prev, newItem]);
      setPreset((prev) => ({
        ...prev,
        assets: {
          ...prev.assets,
          [cleaned]: { ...DEFAULT_ASSET_LAYOUT, kind: "cost_animal" },
        },
      }));
    }
    setSelection({ type: "asset", key: cleaned });
    setNewReservedKey("");
  }

  function resetCurrentSelectionToDefault() {
    if (selection.type === "asset" && selectedAsset) {
      const def =
        DEFAULT_GARDEN_LAYOUT_PRESET.assets[selectedAsset.key] ?? {
          ...DEFAULT_ASSET_LAYOUT,
          kind: selectedAsset.kind,
        };
      setPreset((prev) => ({
        ...prev,
        assets: {
          ...prev.assets,
          [selectedAsset.key]: def,
        },
      }));
      return;
    }

    if (selection.type === "tree") {
      setPreset((prev) => {
        if (batchApplyStage) {
          return {
            ...prev,
            treeStages: {
              ...prev.treeStages,
              [selection.stage]: DEFAULT_GARDEN_LAYOUT_PRESET.treeStages[selection.stage],
            },
          };
        }
        const ovKey = `${selection.species}:${selection.stage}`;
        const nextTreeOv = { ...(prev.overrides.tree ?? {}) };
        delete nextTreeOv[ovKey];
        return {
          ...prev,
          overrides: { ...prev.overrides, tree: nextTreeOv },
        };
      });
      return;
    }

    if (selection.type === "flower") {
      setPreset((prev) => {
        if (batchApplyStage) {
          return {
            ...prev,
            flowerStages: {
              ...prev.flowerStages,
              [selection.stage]: DEFAULT_GARDEN_LAYOUT_PRESET.flowerStages[selection.stage],
            },
          };
        }
        const ovKey = `${selection.species}:${selection.stage}`;
        const nextFlowerOv = { ...(prev.overrides.flower ?? {}) };
        delete nextFlowerOv[ovKey];
        return {
          ...prev,
          overrides: { ...prev.overrides, flower: nextFlowerOv },
        };
      });
    }
  }

  function handleCanvasKeyDown(e: React.KeyboardEvent) {
    if (
      e.key !== "ArrowLeft" &&
      e.key !== "ArrowRight" &&
      e.key !== "ArrowUp" &&
      e.key !== "ArrowDown"
    ) {
      return;
    }
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    if (e.key === "ArrowUp") {
      updateSelectedValues({ rootSinkPx: Math.min(350, activeRootSink + step) });
    } else if (e.key === "ArrowDown") {
      updateSelectedValues({ rootSinkPx: Math.max(-300, activeRootSink - step) });
    } else if (selection.type !== "flower" && !isOffsetXLocked) {
      const nextX =
        e.key === "ArrowLeft"
          ? Math.max(-800, activeOffsetX - step)
          : Math.min(800, activeOffsetX + step);
      updateSelectedValues({ offsetX: nextX });
    }
  }

  async function handleSave() {
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/garden-layout", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preset }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(`저장 실패 (${res.status}): ${data?.error ?? "알 수 없는 오류"}`);
      } else {
        if (data?.preset) setPreset(data.preset);
        setStatusMsg("전역 화원 레이아웃 프리셋(scope='global')이 저장되었습니다.");
      }
    } catch {
      setStatusMsg("저장 중 네트워크 오류가 발생했습니다.");
    } finally {
      setSaving(false);
    }
  }

  const activeTreeSpecies = selection.type === "tree" ? selection.species : "oak";
  const activeTreeStage: GrowthStage = selection.type === "tree" ? selection.stage : 3;
  const activeFlowerSpecies = selection.type === "flower" ? selection.species : "Rose";
  const activeFlowerStage: 1 | 2 | 3 = selection.type === "flower" ? selection.stage : 3;

  const treeFolder =
    TREE_SPECIES_FOLDER[
      (activeTreeSpecies as TreeSpeciesKey) in TREE_SPECIES_FOLDER
        ? (activeTreeSpecies as TreeSpeciesKey)
        : "oak"
    ];
  const previewTreeSrc = encodeURI(`/tree/${treeFolder}/${TREE_STAGE_FILENAMES[activeTreeStage]}`);
  const previewFlowerSrc = encodeURI(
    `/flower/${activeFlowerSpecies}/${FLOWER_STAGE_FILENAMES[activeFlowerStage]}`
  );

  const activeScale =
    selection.type === "asset"
      ? currentAssetLayout.scale
      : selection.type === "tree"
      ? currentTreeLayout.scale
      : currentFlowerLayout.scale;

  const activeRootSink =
    selection.type === "asset"
      ? currentAssetLayout.rootSinkPx
      : selection.type === "tree"
      ? currentTreeLayout.rootSinkPx
      : currentFlowerLayout.rootSinkPx;

  const activeOffsetX =
    selection.type === "asset"
      ? currentAssetLayout.offsetX
      : selection.type === "tree"
      ? currentTreeLayout.offsetX
      : 0;

  const isOffsetXLocked =
    selection.type === "asset"
      ? Boolean(currentAssetLayout.lockOffsetX)
      : selection.type === "tree"
      ? Boolean(currentTreeLayout.lockOffsetX)
      : true;

  return (
    <section className="sketch-box p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
            <Layers className="h-4 w-4" />
            화원 비주얼 에디터
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            모든 화원 에셋·나무·꽃의 위치와 크기를 드래그 및 수치로 편집하고 전역 기본값으로 저장합니다.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-900 bg-zinc-900 px-4 py-1.5 text-xs font-medium text-white hover:bg-zinc-800"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {isOpen ? "에디터 닫기" : "비주얼 에디터 열기"}
        </button>
      </div>

      {isOpen && (
        <div className="mt-5 border-t border-zinc-200 pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowTreeRef(false);
                  setShowFlowerRef(false);
                }}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  !showTreeRef && !showFlowerRef
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                꽃·나무 제외 전체
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowTreeRef(true);
                  setShowFlowerRef(true);
                }}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  showTreeRef && showFlowerRef
                    ? "border-zinc-900 bg-zinc-900 text-white"
                    : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                전체 보기
              </button>
              <button
                type="button"
                onClick={() => setShowTreeRef((v) => !v)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  showTreeRef
                    ? "border-zinc-900 bg-zinc-800 text-white"
                    : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                나무 참고 표시
              </button>
              <button
                type="button"
                onClick={() => setShowFlowerRef((v) => !v)}
                className={`rounded-full border px-2.5 py-1 text-[11px] font-medium ${
                  showFlowerRef
                    ? "border-zinc-900 bg-zinc-800 text-white"
                    : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
                }`}
              >
                꽃 참고 표시
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ["all", "전체"],
                  ["flora", "나무·꽃"],
                  ["animals", "동물·과금동물"],
                  ["reward_animals", "보상 동물"],
                  ["props", "소품(우체통·팻말·개미굴)"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium ${
                    filter === key
                      ? "border-zinc-900 bg-zinc-900 text-white"
                      : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
                  }`}
                >
                  {label}
                </button>
              ))}
              </div>

            <div className="flex flex-col items-end gap-1.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={resetCurrentSelectionToDefault}
                  className="inline-flex items-center gap-1 rounded-full border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  코드 기본값으로 초기화
                </button>
                <button
                  type="button"
                  disabled={saving || loading}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1 rounded-full border border-zinc-900 bg-zinc-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? "저장 중..." : "전역 기본값으로 저장"}
                </button>
              </div>
              <button
                type="button"
                onClick={() => setPreset(DEFAULT_GARDEN_LAYOUT_PRESET)}
                className="inline-flex items-center gap-1 rounded-full border border-red-300 bg-white px-3 py-1 text-[11px] font-medium text-red-600 hover:bg-red-50"
              >
                <RotateCcw className="h-3 w-3" />
                전체 초기화
              </button>
            </div>
          </div>

          {statusMsg && (
            <div className="flex items-center justify-between rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-800">
              <span>{statusMsg}</span>
              <button type="button" onClick={() => setStatusMsg(null)}>
                <X className="h-3.5 w-3.5 text-zinc-500" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* 좌측: 검색 및 에셋 선택 목록 */}
            <div className="lg:col-span-4 space-y-2.5">
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="에셋 검색..."
                  className="w-full rounded-lg border border-zinc-300 bg-white pl-8 pr-3 py-1.5 text-xs"
                />
              </div>

              <div className="max-h-72 overflow-y-auto rounded-lg border border-zinc-200 divide-y divide-zinc-100 bg-white">
                {filteredItems.map((item) => {
                  const isSelected =
                    (selection.type === "asset" &&
                      item.target.type === "asset" &&
                      selection.key === item.target.key) ||
                    (selection.type === "tree" &&
                      item.target.type === "tree" &&
                      selection.species === item.target.species &&
                      selection.stage === item.target.stage) ||
                    (selection.type === "flower" &&
                      item.target.type === "flower" &&
                      selection.species === item.target.species &&
                      selection.stage === item.target.stage);

                  const isHidden = Boolean(hiddenIds[item.id]);
                  const isLocked = Boolean(lockedIds[item.id]);

                  return (
                    <div
                      key={item.id}
                      className={`flex items-center justify-between px-2.5 py-1.5 text-xs ${
                        isSelected ? "bg-zinc-900 text-white" : "hover:bg-zinc-50 text-zinc-800"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelection(item.target)}
                        className="flex-1 truncate text-left pr-2"
                      >
                        {item.label}
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        {item.target.type === "asset" && (() => {
                          const targetKey = item.target.key;
                          const normKey = normalizeAssetKey(targetKey);
                          const isPlacedInPreset = Boolean(
                            preset.assets[normKey] ?? preset.assets[targetKey]
                          );
                          if (!isPlacedInPreset) {
                            return (
                              <button
                                type="button"
                                onClick={() => {
                                  const assetObj = assets.find((a) => a.key === targetKey);
                                  setPreset((prev) => ({
                                    ...prev,
                                    assets: {
                                      ...prev.assets,
                                      [normKey]: {
                                        ...DEFAULT_ASSET_LAYOUT,
                                        offsetX: 0,
                                        rootSinkPx: 0,
                                        scale: 1,
                                        zIndex: 10,
                                        kind: assetObj?.kind ?? "animal",
                                      },
                                    },
                                  }));
                                  setHiddenIds((prev) => ({ ...prev, [item.id]: false }));
                                  setSelection({ type: "asset", key: targetKey });
                                }}
                                className="inline-flex items-center gap-0.5 rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-medium text-white hover:bg-blue-700"
                              >
                                <Plus className="h-2.5 w-2.5" />
                                화면에 추가
                              </button>
                            );
                          }
                          return (
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                isSelected
                                  ? "bg-blue-500 text-white"
                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              }`}
                            >
                              {isSelected ? "선택됨" : "배치됨"}
                            </span>
                          );
                        })()}
                        <button
                          type="button"
                          title={isHidden ? "미리보기 표시" : "미리보기 숨김"}
                          onClick={() =>
                            setHiddenIds((prev) => ({ ...prev, [item.id]: !isHidden }))
                          }
                          className={`p-1 rounded ${
                            isSelected ? "hover:bg-white/20" : "hover:bg-zinc-200"
                          }`}
                        >
                          {isHidden ? <EyeOff className="h-3 w-3 opacity-60" /> : <Eye className="h-3 w-3" />}
                        </button>
                        <button
                          type="button"
                          title={isLocked ? "드래그 잠금 해제" : "드래그 잠금"}
                          onClick={() =>
                            setLockedIds((prev) => ({ ...prev, [item.id]: !isLocked }))
                          }
                          className={`p-1 rounded ${
                            isSelected ? "hover:bg-white/20" : "hover:bg-zinc-200"
                          }`}
                        >
                          {isLocked ? <Lock className="h-3 w-3 text-amber-500" /> : <Unlock className="h-3 w-3 opacity-60" />}
                        </button>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] ${
                            isSelected ? "bg-white/20 text-white" : "bg-zinc-100 text-zinc-600"
                          }`}
                        >
                          {item.badge}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newReservedKey}
                  onChange={(e) => setNewReservedKey(e.target.value)}
                  placeholder="미래 과금 동물 예약 키"
                  className="flex-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddReservedCostAnimal}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-900 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-100"
                >
                  <Plus className="h-3.5 w-3.5" />
                  예약
                </button>
              </div>
            </div>

            {/* 우측: 실제 화원(/garden)과 동일한 고정 노트 프레임 + 드래그 + 수치 컨트롤 */}
            <div className="lg:col-span-8 space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-zinc-600">
                  화원 스테이지 미리보기 (/garden 동일 비율)
                </span>
                <div className="inline-flex rounded-full border border-zinc-300 bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode("fit")}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      viewMode === "fit" ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"
                    }`}
                  >
                    맞춤 축소
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("full")}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      viewMode === "full" ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100"
                    }`}
                  >
                    원본 비율(100%)
                  </button>
                </div>
              </div>

              <div
                tabIndex={0}
                onKeyDown={handleCanvasKeyDown}
                className="w-full overflow-x-auto rounded-xl border border-zinc-300 bg-[#f4f1ea] p-2 focus:outline-none focus:ring-2 focus:ring-zinc-900/30"
              >
                <div
                  className="relative mx-auto overflow-hidden rounded-lg border border-zinc-900 bg-[#fbfaf7] select-none shadow-sm"
                  style={{
                    width: viewMode === "fit" ? "100%" : `${GARDEN_STAGE_WIDTH_PX}px`,
                    height: viewMode === "fit" ? `${Math.round(GARDEN_STAGE_HEIGHT_PX * 0.68)}px` : `${GARDEN_STAGE_HEIGHT_PX}px`,
                  }}
                >
                  <div
                    className="relative origin-top-left"
                    style={{
                      width: `${GARDEN_STAGE_WIDTH_PX}px`,
                      height: `${GARDEN_STAGE_HEIGHT_PX}px`,
                      transform: `scale(${viewScale})`,
                    }}
                  >
                    {/* 화원 지면선 (ground-line): GROUND_LINE_BOTTOM_PX 고정 */}
                    <div
                      style={{ bottom: `${GROUND_LINE_BOTTOM_PX}px` }}
                      className="boil-line absolute inset-x-0 h-[2px] bg-neutral-900 z-[1]"
                      aria-hidden="true"
                    />
                    <span
                      style={{ bottom: `${GROUND_LINE_BOTTOM_PX + 4}px` }}
                      className="absolute right-3 text-[10px] text-zinc-400"
                    >
                      ground-line (bottom: {GROUND_LINE_BOTTOM_PX}px)
                    </span>

                    {/* 나무 참고 레이어 */}
                    {(showTreeRef || selection.type === "tree") && (
                      <div
                        onPointerDown={selection.type === "tree" && !lockedIds[`tree:${activeTreeSpecies}:${activeTreeStage}`] ? handlePointerDown : undefined}
                        onPointerMove={selection.type === "tree" && !lockedIds[`tree:${activeTreeSpecies}:${activeTreeStage}`] ? handlePointerMove : undefined}
                        onPointerUp={selection.type === "tree" ? handlePointerUp : undefined}
                        className={`absolute bottom-[150px] left-1/2 ${
                          selection.type === "tree" && !lockedIds[`tree:${activeTreeSpecies}:${activeTreeStage}`]
                            ? "cursor-grab active:cursor-grabbing border border-dashed border-blue-600/80 rounded"
                            : "pointer-events-none opacity-55"
                        }`}
                        style={computeGardenPlacement({
                          baseLeftPercent: 50,
                          offsetX: currentTreeLayout.offsetX,
                          rootSinkPx: currentTreeLayout.rootSinkPx,
                          scale: currentTreeLayout.scale,
                          zIndex: 2,
                        })}
                      >
                        <img
                          src={previewTreeSrc}
                          alt="나무 미리보기"
                          style={{
                            height: `${TREE_STAGE_HEIGHT_PX[activeTreeStage]}px`,
                          }}
                          className="w-auto object-contain"
                          draggable={false}
                        />
                      </div>
                    )}

                    {/* 꽃 참고 레이어 (좌우 드래그 잠금) */}
                    {(showFlowerRef || selection.type === "flower") && (
                      <div
                        onPointerDown={selection.type === "flower" && !lockedIds[`flower:${activeFlowerSpecies}:${activeFlowerStage}`] ? handlePointerDown : undefined}
                        onPointerMove={selection.type === "flower" && !lockedIds[`flower:${activeFlowerSpecies}:${activeFlowerStage}`] ? handlePointerMove : undefined}
                        onPointerUp={selection.type === "flower" ? handlePointerUp : undefined}
                        className={`absolute bottom-[150px] left-[28%] ${
                          selection.type === "flower" && !lockedIds[`flower:${activeFlowerSpecies}:${activeFlowerStage}`]
                            ? "cursor-ns-resize border border-dashed border-blue-600/80 rounded"
                            : "pointer-events-none opacity-55"
                        }`}
                        style={computeGardenPlacement({
                          baseLeftPercent: 28,
                          offsetX: 0,
                          rootSinkPx: currentFlowerLayout.rootSinkPx,
                          scale: currentFlowerLayout.scale,
                          zIndex: 9,
                        })}
                      >
                        <img
                          src={previewFlowerSrc}
                          alt="꽃 미리보기"
                          className="h-24 w-auto object-contain"
                          draggable={false}
                        />
                      </div>
                    )}

                    {/* 모든 비-식물 에셋 동시 렌더링 (little_bird는 나무 꼭대기 자동 고정·편집 잠금) */}
                    {assets.map((asset, idx) => {
                      const itemId = `asset:${asset.key}`;
                      if (hiddenIds[itemId]) return null;
                      const isLocked = Boolean(lockedIds[itemId]);
                      const layout = resolveAssetLayout(preset, asset.key, asset.kind);
                      const isSelected = selection.type === "asset" && selection.key === asset.key;
                      const baseLeftPct = 50;

                      return (
                        <div
                          key={asset.key}
                          onPointerDown={(e) => {
                            setSelection({ type: "asset", key: asset.key });
                            if (isLocked) return;
                            e.currentTarget.setPointerCapture(e.pointerId);
                            dragRef.current = {
                              startX: e.clientX,
                              startY: e.clientY,
                              origOffsetX: layout.offsetX,
                              origRootSinkPx: layout.rootSinkPx,
                            };
                          }}
                          onPointerMove={isSelected && !isLocked ? handlePointerMove : undefined}
                          onPointerUp={isSelected && !isLocked ? handlePointerUp : undefined}
                          title={`${asset.label} (${asset.key})`}
                          className={`absolute bottom-[150px] ${
                            isLocked ? "cursor-not-allowed opacity-85" : "cursor-grab active:cursor-grabbing"
                          } rounded ${
                            isSelected ? "border border-dashed border-blue-600/90 bg-blue-50/20" : "hover:border hover:border-dashed hover:border-zinc-400"
                          }`}
                          style={computeGardenPlacement({
                            baseLeftPercent: baseLeftPct,
                            offsetX: layout.offsetX,
                            rootSinkPx: layout.rootSinkPx,
                            scale: layout.scale,
                            zIndex: isSelected ? Math.max(layout.zIndex, 30) : layout.zIndex,
                          })}
                        >
                          {brokenImageKeys[asset.key] ? (
                            <div className="flex h-16 w-16 flex-col items-center justify-center rounded border border-dashed border-red-400 bg-red-50/90 px-1 text-center">
                              <span className="text-[10px] font-semibold text-red-700">
                                이미지 오류
                              </span>
                              <span className="max-w-full truncate text-[9px] text-red-600">
                                {asset.key}
                              </span>
                            </div>
                          ) : (
                            <img
                              src={asset.imagePath}
                              alt={asset.label}
                              onError={() =>
                                setBrokenImageKeys((prev) => ({ ...prev, [asset.key]: true }))
                              }
                              className={`w-auto object-contain ${
                                asset.kind === "mailbox"
                                  ? "h-[68px]"
                                  : asset.kind === "sign"
                                  ? "h-[88px]"
                                  : asset.kind === "ant_hill"
                                  ? "h-[54px]"
                                  : asset.kind === "little_bird"
                                  ? "h-11"
                                  : "h-16"
                              }`}
                              draggable={false}
                            />
                          )}
                          {asset.isReserved && (
                            <span className="pointer-events-none absolute -bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold text-amber-800 border border-amber-300">
                              에디터 미리보기 전용
                            </span>
                          )}
                          {isSelected && (
                            <span className="pointer-events-none absolute -top-6 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] font-mono text-white shadow">
                              x:{layout.offsetX} y:{layout.rootSinkPx} s:{layout.scale.toFixed(2)}
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {(selection.type === "tree" || selection.type === "flower") && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-800">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={batchApplyStage}
                      onChange={(e) => setBatchApplyStage(e.target.checked)}
                    />
                    <span>
                      동일 단계에 일괄 적용 (OFF 시 현재 품종만{" "}
                      <code className="text-[11px] text-zinc-600">overrides</code> 예외로 저장)
                    </span>
                  </label>
                  {!batchApplyStage && (
                    <button
                      type="button"
                      onClick={() => {
                        const ovKey = `${selection.species}:${selection.stage}`;
                        setPreset((prev) => {
                          if (selection.type === "tree") {
                            const next = { ...(prev.overrides.tree ?? {}) };
                            delete next[ovKey];
                            return { ...prev, overrides: { ...prev.overrides, tree: next } };
                          }
                          const next = { ...(prev.overrides.flower ?? {}) };
                          delete next[ovKey];
                          return { ...prev, overrides: { ...prev.overrides, flower: next } };
                        });
                      }}
                      className="rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100"
                    >
                      해당 단계/개체 예외 해제
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-600">크기 (scale)</span>
                    <input
                      type="number"
                      min={0.05}
                      max={22}
                      step={0.05}
                      value={activeScale}
                      onChange={(e) => updateSelectedValues({ scale: Number(e.target.value) })}
                      className="w-16 rounded border border-zinc-300 px-1.5 py-0.5 text-right"
                    />
                  </div>
                  <input
                    type="range"
                    min={0.05}
                    max={22}
                    step={0.05}
                    value={activeScale}
                    onChange={(e) => updateSelectedValues({ scale: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-600">지면선 깊이 (rootSinkPx)</span>
                    <input
                      type="number"
                      min={-300}
                      max={350}
                      step={1}
                      value={activeRootSink}
                      onChange={(e) => updateSelectedValues({ rootSinkPx: Number(e.target.value) })}
                      className="w-16 rounded border border-zinc-300 px-1.5 py-0.5 text-right"
                    />
                  </div>
                  <input
                    type="range"
                    min={-300}
                    max={350}
                    step={1}
                    value={activeRootSink}
                    onChange={(e) => updateSelectedValues({ rootSinkPx: Number(e.target.value) })}
                    className="w-full"
                  />
                </div>

                {selection.type !== "flower" ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-zinc-600">좌우 오프셋 (offsetX)</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateSelectedValues({ lockOffsetX: !isOffsetXLocked })}
                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                            isOffsetXLocked
                              ? "border-zinc-900 bg-zinc-900 text-white"
                              : "border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50"
                          }`}
                        >
                          {isOffsetXLocked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                          좌우 고정
                        </button>
                        <input
                          type="number"
                          min={-800}
                          max={800}
                          step={1}
                          disabled={isOffsetXLocked}
                          value={activeOffsetX}
                          onChange={(e) => updateSelectedValues({ offsetX: Number(e.target.value) })}
                          className="w-16 rounded border border-zinc-300 px-1.5 py-0.5 text-right disabled:bg-zinc-100 disabled:text-zinc-400"
                        />
                      </div>
                    </div>
                    <input
                      type="range"
                      min={-800}
                      max={800}
                      step={1}
                      disabled={isOffsetXLocked}
                      value={activeOffsetX}
                      onChange={(e) => updateSelectedValues({ offsetX: Number(e.target.value) })}
                      className="w-full disabled:opacity-40"
                    />
                  </div>
                ) : (
                  <div className="flex items-center rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-[11px] text-zinc-500">
                    꽃은 꾸미기 모드 보호를 위해 좌우 이동이 잠겨 있습니다.
                  </div>
                )}

                {selection.type === "asset" && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-600">레이어 (z-index)</span>
                      <input
                        type="number"
                        min={1}
                        max={50}
                        step={1}
                        value={currentAssetLayout.zIndex}
                        onChange={(e) => updateSelectedValues({ zIndex: Number(e.target.value) })}
                        className="w-16 rounded border border-zinc-300 px-1.5 py-0.5 text-right"
                      />
                    </div>
                    <input
                      type="range"
                      min={1}
                      max={50}
                      step={1}
                      value={currentAssetLayout.zIndex}
                      onChange={(e) => updateSelectedValues({ zIndex: Number(e.target.value) })}
                      className="w-full"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
