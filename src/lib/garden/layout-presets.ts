import { TREE_ROOT_SINK_PX } from "@/lib/garden/assets";
import type { GrowthStage } from "@/lib/types/garden";

export type GardenAssetKind =
  | "mailbox"
  | "sign"
  | "ant_hill"
  | "little_bird"
  | "animal"
  | "cost_animal"
  | "reward_animal";

export interface AssetLayout {
  offsetX: number;
  rootSinkPx: number;
  scale: number;
  zIndex: number;
  kind: GardenAssetKind;
  lockOffsetX?: boolean;
}

export interface TreeStageLayout {
  rootSinkPx: number;
  scale: number;
  offsetX: number;
  lockOffsetX?: boolean;
}

export interface FlowerStageLayout {
  rootSinkPx: number;
  scale: number;
}

export type StageLayout = TreeStageLayout | FlowerStageLayout;

export interface GardenLayoutOverrides {
  tree?: Record<string, Partial<TreeStageLayout>>;
  flower?: Record<string, Partial<FlowerStageLayout>>;
}

export interface GardenLayoutPreset {
  assets: Record<string, AssetLayout>;
  treeStages: Record<1 | 2 | 3 | 4 | 5, TreeStageLayout>;
  flowerStages: Record<1 | 2 | 3, FlowerStageLayout>;
  overrides: GardenLayoutOverrides;
}

export interface CollectedGardenAsset {
  key: string;
  label: string;
  imagePath: string;
  kind: GardenAssetKind;
  isReserved?: boolean;
}

export const DEFAULT_ASSET_LAYOUT: Omit<AssetLayout, "kind"> = {
  offsetX: 0,
  rootSinkPx: 0,
  scale: 1,
  zIndex: 10,
};

export const DEFAULT_GARDEN_LAYOUT_PRESET: GardenLayoutPreset = {
  assets: {
    mailbox: { offsetX: 0, rootSinkPx: 0, scale: 1, zIndex: 12, kind: "mailbox" },
    sign: { offsetX: 0, rootSinkPx: 0, scale: 1, zIndex: 12, kind: "sign" },
    ant_hill: { offsetX: 0, rootSinkPx: 0, scale: 1, zIndex: 11, kind: "ant_hill" },
    little_bird: { offsetX: 0, rootSinkPx: 0, scale: 1, zIndex: 25, kind: "little_bird" },
    snail: { offsetX: 0, rootSinkPx: 0, scale: 1, zIndex: 20, kind: "animal" },
    little_owl: { offsetX: 0, rootSinkPx: 0, scale: 1, zIndex: 20, kind: "animal" },
    pig: { offsetX: 0, rootSinkPx: 0, scale: 1, zIndex: 20, kind: "reward_animal" },
  },
  treeStages: {
    1: { rootSinkPx: TREE_ROOT_SINK_PX[1], scale: 1, offsetX: 0 },
    2: { rootSinkPx: TREE_ROOT_SINK_PX[2], scale: 1, offsetX: 0 },
    3: { rootSinkPx: TREE_ROOT_SINK_PX[3], scale: 1, offsetX: 0 },
    4: { rootSinkPx: TREE_ROOT_SINK_PX[4], scale: 1, offsetX: 0 },
    5: { rootSinkPx: TREE_ROOT_SINK_PX[5], scale: 1, offsetX: 0 },
  },
  flowerStages: {
    1: { rootSinkPx: -2, scale: 1 },
    2: { rootSinkPx: -4, scale: 1 },
    3: { rootSinkPx: -6, scale: 1 },
  },
  overrides: {
    tree: {},
    flower: {},
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function numOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function mergeGardenLayoutPreset(raw: unknown): GardenLayoutPreset {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const rawAssets = (obj.assets && typeof obj.assets === "object" ? obj.assets : {}) as Record<
    string,
    Record<string, unknown>
  >;
  const rawTreeStages = (obj.treeStages && typeof obj.treeStages === "object"
    ? obj.treeStages
    : {}) as Record<string, Record<string, unknown>>;
  const rawFlowerStages = (obj.flowerStages && typeof obj.flowerStages === "object"
    ? obj.flowerStages
    : {}) as Record<string, Record<string, unknown>>;
  const rawOverrides = (obj.overrides && typeof obj.overrides === "object"
    ? obj.overrides
    : {}) as Record<string, unknown>;

  const assets: Record<string, AssetLayout> = { ...DEFAULT_GARDEN_LAYOUT_PRESET.assets };
  for (const [key, val] of Object.entries(rawAssets)) {
    if (!val || typeof val !== "object") continue;
    const base = assets[key];
    const kind = (typeof val.kind === "string"
      ? val.kind
      : base?.kind ?? "animal") as GardenAssetKind;
    assets[key] = {
      offsetX: clamp(numOr(val.offsetX, base?.offsetX ?? 0), -800, 800),
      rootSinkPx: clamp(numOr(val.rootSinkPx, base?.rootSinkPx ?? 0), -300, 350),
      scale: clamp(numOr(val.scale, base?.scale ?? 1), 0.05, 22),
      zIndex: clamp(Math.round(numOr(val.zIndex, base?.zIndex ?? 10)), 1, 50),
      kind,
      lockOffsetX: Boolean(val.lockOffsetX ?? base?.lockOffsetX ?? false),
    };
  }

  const treeStages = { ...DEFAULT_GARDEN_LAYOUT_PRESET.treeStages };
  for (const s of [1, 2, 3, 4, 5] as const) {
    const val = rawTreeStages[String(s)];
    if (val && typeof val === "object") {
      treeStages[s] = {
        rootSinkPx: clamp(numOr(val.rootSinkPx, treeStages[s].rootSinkPx), -300, 350),
        scale: clamp(numOr(val.scale, treeStages[s].scale), 0.05, 22),
        offsetX: clamp(numOr(val.offsetX, treeStages[s].offsetX), -800, 800),
        lockOffsetX: Boolean(val.lockOffsetX),
      };
    }
  }

  const flowerStages = { ...DEFAULT_GARDEN_LAYOUT_PRESET.flowerStages };
  for (const s of [1, 2, 3] as const) {
    const val = rawFlowerStages[String(s)];
    if (val && typeof val === "object") {
      // flowerStages: 좌우 offsetX 저장/적용 금지
      flowerStages[s] = {
        rootSinkPx: clamp(numOr(val.rootSinkPx, flowerStages[s].rootSinkPx), -300, 350),
        scale: clamp(numOr(val.scale, flowerStages[s].scale), 0.05, 22),
      };
    }
  }

  const treeOverrides: Record<string, Partial<TreeStageLayout>> = {};
  const rawTreeOv =
    rawOverrides.tree && typeof rawOverrides.tree === "object"
      ? (rawOverrides.tree as Record<string, Record<string, unknown>>)
      : {};
  for (const [k, v] of Object.entries(rawTreeOv)) {
    if (!v || typeof v !== "object") continue;
    const entry: Partial<TreeStageLayout> = {};
    if (typeof v.rootSinkPx === "number" && Number.isFinite(v.rootSinkPx)) {
      entry.rootSinkPx = v.rootSinkPx;
    }
    if (typeof v.scale === "number" && Number.isFinite(v.scale)) {
      entry.scale = clamp(v.scale, 0.05, 22);
    }
    if (typeof v.offsetX === "number" && Number.isFinite(v.offsetX)) {
      entry.offsetX = v.offsetX;
    }
    if (typeof v.lockOffsetX === "boolean") {
      entry.lockOffsetX = v.lockOffsetX;
    }
    if (Object.keys(entry).length > 0) treeOverrides[k] = entry;
  }

  const flowerOverrides: Record<string, Partial<FlowerStageLayout>> = {};
  const rawFlowerOv =
    rawOverrides.flower && typeof rawOverrides.flower === "object"
      ? (rawOverrides.flower as Record<string, Record<string, unknown>>)
      : {};
  for (const [k, v] of Object.entries(rawFlowerOv)) {
    if (!v || typeof v !== "object") continue;
    const entry: Partial<FlowerStageLayout> = {};
    if (typeof v.rootSinkPx === "number" && Number.isFinite(v.rootSinkPx)) {
      entry.rootSinkPx = v.rootSinkPx;
    }
    if (typeof v.scale === "number" && Number.isFinite(v.scale)) {
      entry.scale = clamp(v.scale, 0.05, 22);
    }
    // flower overrides에서도 offsetX는 저장/적용 금지
    if (Object.keys(entry).length > 0) flowerOverrides[k] = entry;
  }

  return {
    assets,
    treeStages,
    flowerStages,
    overrides: {
      tree: treeOverrides,
      flower: flowerOverrides,
    },
  };
}

export function normalizeAssetKey(rawKey: string): string {
  const normalized = rawKey
    .replace(/\.[^.]+$/, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
  if (normalized === "ant_burrow") return "ant_hill";
  return normalized;
}

export function resolveAssetLayout(
  preset: GardenLayoutPreset,
  assetKey: string,
  defaultKind: GardenAssetKind = "animal"
): AssetLayout {
  const normalized = normalizeAssetKey(assetKey);
  const found = preset.assets[normalized] ?? preset.assets[assetKey];
  if (found) return found;
  return { ...DEFAULT_ASSET_LAYOUT, kind: defaultKind };
}

export function resolveTreeStageLayout(
  preset: GardenLayoutPreset,
  stage: GrowthStage,
  speciesKey?: string
): TreeStageLayout {
  const base = preset.treeStages[stage] ?? DEFAULT_GARDEN_LAYOUT_PRESET.treeStages[stage];
  if (!speciesKey) return base;
  const ov = preset.overrides.tree?.[`${speciesKey}:${stage}`];
  if (!ov) return base;
  return {
    rootSinkPx: ov.rootSinkPx ?? base.rootSinkPx,
    scale: ov.scale ?? base.scale,
    offsetX: ov.offsetX ?? base.offsetX,
  };
}

export function resolveFlowerStageLayout(
  preset: GardenLayoutPreset,
  stage: 1 | 2 | 3,
  flowerType?: string
): FlowerStageLayout {
  const base = preset.flowerStages[stage] ?? DEFAULT_GARDEN_LAYOUT_PRESET.flowerStages[stage];
  if (!flowerType) return base;
  const ov = preset.overrides.flower?.[`${flowerType}:${stage}`];
  if (!ov) return base;
  return {
    rootSinkPx: ov.rootSinkPx ?? base.rootSinkPx,
    scale: ov.scale ?? base.scale,
  };
}

export const GROUND_LINE_BOTTOM_PX = 150;
export const GARDEN_STAGE_WIDTH_PX = 960;
export const GARDEN_STAGE_HEIGHT_PX = 540;

export function computeGardenPlacement(params: {
  baseLeftPercent?: number;
  leftPx?: number;
  offsetX?: number;
  rootSinkPx?: number;
  scale?: number;
  zIndex?: number;
}) {
  const offsetX = params.offsetX ?? 0;
  const rootSinkPx = params.rootSinkPx ?? 0;
  const scale = params.scale ?? 1;
  const left =
    params.leftPx !== undefined
      ? `calc(${params.leftPx}px + ${offsetX}px)`
      : `calc(${params.baseLeftPercent ?? 50}% + ${offsetX}px)`;

  return {
    left,
    bottom: `calc(${GROUND_LINE_BOTTOM_PX}px + ${rootSinkPx}px)`,
    transform: `translateX(-50%) scale(${scale})`,
    transformOrigin: "bottom center" as const,
    zIndex: params.zIndex ?? 10,
  };
}
