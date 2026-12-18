export type FlowerTypeKey =
  | "daisy"
  | "tulip"
  | "sunflower"
  | "rose"
  | "morning_glory"
  | "lavender";

export type FlowerSpeciesKey = FlowerTypeKey;

export type FlowerStage = 1 | 2 | 3;

export const FLOWER_TYPE_FOLDER: Record<FlowerTypeKey, string> = {
  daisy: "Daisy",
  tulip: "Tulip",
  sunflower: "Sunflower",
  rose: "Rose",
  morning_glory: "Morning glory",
  lavender: "Lavender",
};

export const FLOWER_TYPE_LABEL: Record<FlowerTypeKey, string> = {
  daisy: "데이지",
  tulip: "튤립",
  sunflower: "해바라기",
  rose: "장미",
  morning_glory: "나팔꽃",
  lavender: "라벤더",
};

export const FLOWER_SPECIES_LABEL = FLOWER_TYPE_LABEL;

export const FLOWER_STAGE_FILENAMES: Record<FlowerStage, string> = {
  1: "Sprout.png",
  2: "Bud.png",
  3: "Full bloom.png",
};

export const FLOWER_STAGE_LABELS: Record<FlowerStage, string> = {
  1: "1단계 · 새싹 (Sprout)",
  2: "2단계 · 꽃봉오리 (Bud)",
  3: "3단계 · 만개 (Full bloom)",
};

/** 꽃 단계별 기본 표시 높이(px) */
export const FLOWER_STAGE_HEIGHT_PX: Record<FlowerStage, number> = {
  1: 36,
  2: 52,
  3: 72,
};

/** 꽃 단계별 지면선 아래 뿌리 깊이 보정값(px, 음수일수록 땅 아래로 내려감) */
export const FLOWER_ROOT_SINK_PX: Record<FlowerStage, number> = {
  1: -12,
  2: -16,
  3: -20,
};

export function getFlowerStageByProgress(progress: number): FlowerStage {
  if (progress >= 67) return 3;
  if (progress >= 34) return 2;
  return 1;
}

export function getFlowerImagePath(flowerType: string, progress: number): string {
  const normalized = flowerType.toLowerCase().replace(/\s+/g, "_");
  const key = (
    normalized in FLOWER_TYPE_FOLDER ? normalized : "daisy"
  ) as FlowerTypeKey;
  const folder = FLOWER_TYPE_FOLDER[key];
  const stage = getFlowerStageByProgress(progress);
  const file = FLOWER_STAGE_FILENAMES[stage];
  return encodeURI(`/flower/${folder}/${file}`);
}

export function getFlowerLabel(flowerType: string): string {
  const normalized = flowerType.toLowerCase().replace(/\s+/g, "_");
  return (
    FLOWER_TYPE_LABEL[normalized as FlowerTypeKey] ?? flowerType
  );
}

/**
 * 취미 꽃은 1~3단계 어느 단계에서도 현재 인생 목표 나무의 렌더 높이보다 항상 작게 제한
 * (나무 높이의 최대 45% 상한)
 */
export function getClampedFlowerHeight(
  flowerStage: FlowerStage,
  treeHeightPx: number
): number {
  const base = FLOWER_STAGE_HEIGHT_PX[flowerStage];
  const maxAllowed = Math.max(24, Math.round(treeHeightPx * 0.45));
  return Math.min(base, maxAllowed);
}

export const getFlowerDisplayHeightPx = getClampedFlowerHeight;
