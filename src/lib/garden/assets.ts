import type { DiaryWeather, GrowthStage, VisitorCategory, VisitorGroup } from "@/lib/types/garden";

export type TreeSpeciesKey = "oak" | "cherry" | "pine" | "apple" | "zelkova";

export const TREE_SPECIES_FOLDER: Record<TreeSpeciesKey, string> = {
  oak: "Oak",
  cherry: "cherry",
  pine: "pine",
  apple: "apple",
  zelkova: "zelkova",
};

export const TREE_SPECIES_LABEL: Record<TreeSpeciesKey, string> = {
  oak: "참나무",
  cherry: "벚나무",
  pine: "소나무",
  apple: "사과나무",
  zelkova: "느티나무",
};

export const TREE_STAGE_FILENAMES: Record<GrowthStage, string> = {
  1: "Sprout.png",
  2: "seedling.png",
  3: "young tree.png",
  4: "mature tree.png",
  5: "tree in full bloom.png",
};

export const TREE_STAGE_LABELS: Record<GrowthStage, string> = {
  1: "1단계 · 새싹 (Sprout)",
  2: "2단계 · 어린 묘목 (Seedling)",
  3: "3단계 · 젊은 나무 (Young Tree)",
  4: "4단계 · 성숙한 나무 (Mature Tree)",
  5: "5단계 · 만개한 나무 (Full Bloom)",
};

/** 나무 단계별 표시 높이(px, 1단계 새싹 → 5단계 만개 나무) */
export const TREE_STAGE_HEIGHT_PX: Record<GrowthStage, number> = {
  1: 64,
  2: 125,
  3: 210,
  4: 310,
  5: 365,
};

/** 나무 단계별 지면선 아래 뿌리 깊이 보정값(px, 음수일수록 땅 아래로 내려감) */
export const TREE_ROOT_SINK_PX: Record<GrowthStage, number> = {
  1: -28,
  2: -36,
  3: -44,
  4: -56,
  5: -68,
};

/** 나무 단계별 중앙 안전거리(가로폭 px) - 지면 동물이 나무에 파묻히지 않도록 확보 */
export const TREE_CLEARANCE_PX: Record<GrowthStage, number> = {
  1: 80,
  2: 120,
  3: 170,
  4: 250,
  5: 310,
};

export interface GroundSlotPlacement {
  animal: AnimalAssetSpec;
  leftPx: number;
  scale: number;
}

/**
 * 지면 동물 무겹침(AABB) 동적 슬롯 배분:
 * 중앙 나무 안전거리(treeClearancePx)를 기준으로 좌/우 구역을 분리해 배치합니다.
 */
export function computeGroundAnimalSlots(
  groundAnimals: AnimalAssetSpec[],
  stageWidthPx: number,
  treeClearancePx: number
): GroundSlotPlacement[] {
  if (groundAnimals.length === 0 || stageWidthPx <= 0) return [];

  const paddingX = 24;
  const centerX = stageWidthPx / 2;
  const halfClearance = treeClearancePx / 2;

  const leftMax = Math.max(paddingX, centerX - halfClearance - 12);
  const rightMin = Math.min(stageWidthPx - paddingX, centerX + halfClearance + 12);

  const leftAnimals: AnimalAssetSpec[] = [];
  const rightAnimals: AnimalAssetSpec[] = [];

  groundAnimals.forEach((a, idx) => {
    if (idx % 2 === 0) leftAnimals.push(a);
    else rightAnimals.push(a);
  });

  const placements: GroundSlotPlacement[] = [];
  const baseWidth = 52;
  const gap = 14;

  function placeInZone(
    list: AnimalAssetSpec[],
    zoneStart: number,
    zoneEnd: number
  ) {
    const zoneWidth = Math.max(0, zoneEnd - zoneStart);
    if (list.length === 0 || zoneWidth < 36) return;

    const neededWidth = list.length * baseWidth + (list.length - 1) * gap;
    const scale =
      neededWidth > zoneWidth
        ? Math.max(0.72, zoneWidth / neededWidth)
        : 1;
    const itemW = baseWidth * scale;
    const itemGap = gap * scale;
    const totalUsed = list.length * itemW + (list.length - 1) * itemGap;
    const startX = zoneStart + (zoneWidth - totalUsed) / 2;

    list.forEach((animal, i) => {
      const center = startX + i * (itemW + itemGap) + itemW / 2;
      // AABB 겹침 방지: 나무 안전거리 침범 시 스킵
      if (center > centerX - halfClearance && center < centerX + halfClearance) {
        return;
      }
      placements.push({ animal, leftPx: center, scale });
    });
  }

  placeInZone(leftAnimals, paddingX, leftMax);
  placeInZone(rightAnimals, rightMin, stageWidthPx - paddingX);

  return placements;
}

/** 생명체 배치 규칙: 지면 고정(ground) vs 날아다니는 곤충(sky) vs 나무 꼭대기 마스코트(tree_top) */
export type VisitorPlacementMode = "ground" | "sky" | "tree_top";

export const LITTLE_BIRD_ASSET = {
  species_code: "little_bird",
  species_name: "작은 새",
  imagePath: encodeURI("/animals/little bird.png"),
  placement: "tree_top" as VisitorPlacementMode,
};

export const VISITOR_PLACEMENT_MODE: Record<string, VisitorPlacementMode> = {
  // 날아다니는 곤충 그룹 (sky)
  butterfly: "sky",
  bee: "sky",
  ladybug: "sky",
  firefly: "sky",
  dragonfly: "sky",
  // 지면 고정 그룹 (ground) - owl, little_owl 포함 나머지 전부
  owl: "ground",
  little_owl: "ground",
  frog: "ground",
  squirrel: "ground",
  hedgehog: "ground",
  rabbit: "ground",
  fox: "ground",
  deer: "ground",
  snail: "ground",
  tree_frog: "ground",
  mole: "ground",
  snow_rabbit: "ground",
};

/** 지면 고정 동물 바닥 오프셋(px) */
export const ANIMAL_GROUND_OFFSET_PX: Record<string, number> = {
  mole: 0,
};

export function getTreeStageByProgress(progress: number): GrowthStage {
  if (progress >= 90) return 5;
  if (progress >= 65) return 4;
  if (progress >= 40) return 3;
  if (progress >= 20) return 2;
  return 1;
}

export function getTreeImagePath(species: string, progress: number): string {
  const key = (
    species in TREE_SPECIES_FOLDER ? species : "oak"
  ) as TreeSpeciesKey;
  const folder = TREE_SPECIES_FOLDER[key];
  const stage = getTreeStageByProgress(progress);
  const file = TREE_STAGE_FILENAMES[stage];
  return `/tree/${folder}/${file}`;
}

export interface AnimalAssetSpec {
  species_code: string;
  species_name: string;
  imagePath: string;
  visitor_group: VisitorGroup;
  trigger_key: string;
  category: VisitorCategory;
  habitat: "ground" | "air";
  hint: string;
  speech: string;
  /** x: 가로 위치(%), y: air일 때 상단에서의 높이(%) */
  pos: { x: number; y: number };
}

export const ANIMAL_CATALOG: AnimalAssetSpec[] = [
  // 성장 조건별 방문객
  {
    species_code: "butterfly",
    species_name: "나비",
    imagePath: "/animals/butterfly.png",
    visitor_group: "growth",
    trigger_key: "flower_1",
    category: "insect",
    habitat: "air",
    hint: "취미 꽃 1송이 이상 심기",
    speech: "꽃향기를 따라 날아왔어요!",
    pos: { x: 74, y: 34 },
  },
  {
    species_code: "bee",
    species_name: "꿀벌",
    imagePath: "/animals/bee.png",
    visitor_group: "growth",
    trigger_key: "flower_3",
    category: "insect",
    habitat: "air",
    hint: "취미 꽃 3송이 이상 심기",
    speech: "윙윙~ 오늘도 부지런히!",
    pos: { x: 82, y: 42 },
  },
  {
    species_code: "ladybug",
    species_name: "무당벌레",
    imagePath: "/animals/ladybug.png",
    visitor_group: "growth",
    trigger_key: "flower_3",
    category: "insect",
    habitat: "air",
    hint: "취미 꽃 3송이 이상 심기",
    speech: "잎사귀 위가 참 포근해요.",
    pos: { x: 68, y: 48 },
  },
  {
    species_code: "firefly",
    species_name: "반딧불이",
    imagePath: "/animals/firefly.png",
    visitor_group: "growth",
    trigger_key: "flower_4",
    category: "insect",
    habitat: "air",
    hint: "취미 꽃 4송이 이상 심기",
    speech: "작은 불빛으로 응원할게요!",
    pos: { x: 86, y: 24 },
  },
  {
    species_code: "squirrel",
    species_name: "다람쥐",
    imagePath: "/animals/squirrel.png",
    visitor_group: "growth",
    trigger_key: "tree_2",
    category: "animal",
    habitat: "ground",
    hint: "인생 목표 나무 2단계 이상",
    speech: "도토리 하나 챙겨왔어요!",
    pos: { x: 24, y: 0 },
  },
  {
    species_code: "hedgehog",
    species_name: "고슴도치",
    imagePath: "/animals/hedgehog.png",
    visitor_group: "growth",
    trigger_key: "tree_2",
    category: "animal",
    habitat: "ground",
    hint: "인생 목표 나무 2단계 이상",
    speech: "조심조심 산책 중이에요.",
    pos: { x: 14, y: 0 },
  },
  {
    species_code: "rabbit",
    species_name: "토끼",
    imagePath: "/animals/rabbit.png",
    visitor_group: "growth",
    trigger_key: "tree_3",
    category: "animal",
    habitat: "ground",
    hint: "인생 목표 나무 3단계 이상",
    speech: "깡충! 나무가 많이 자랐네요!",
    pos: { x: 66, y: 0 },
  },
  {
    species_code: "fox",
    species_name: "여우",
    imagePath: "/animals/fox.png",
    visitor_group: "growth",
    trigger_key: "tree_3",
    category: "animal",
    habitat: "ground",
    hint: "인생 목표 나무 3단계 이상",
    speech: "햇살 좋은 그늘이네요.",
    pos: { x: 34, y: 0 },
  },
  {
    species_code: "owl",
    species_name: "부엉이",
    imagePath: "/animals/Owl.png",
    visitor_group: "growth",
    trigger_key: "tree_5",
    category: "bird",
    habitat: "air",
    hint: "인생 목표 나무 5단계 달성",
    speech: "깊은 밤에도 지켜보고 있어요.",
    pos: { x: 38, y: 26 },
  },
  {
    species_code: "deer",
    species_name: "사슴",
    imagePath: "/animals/deer.png",
    visitor_group: "growth",
    trigger_key: "tree_5",
    category: "animal",
    habitat: "ground",
    hint: "인생 목표 나무 5단계 달성",
    speech: "멋진 숲을 이뤄내셨군요!",
    pos: { x: 78, y: 0 },
  },

  // 날씨 전용 방문객
  {
    species_code: "dragonfly",
    species_name: "잠자리",
    imagePath: "/animals/dragonfly.png",
    visitor_group: "weather",
    trigger_key: "sunny",
    category: "insect",
    habitat: "air",
    hint: "맑음(sunny) 날씨일 때 방문",
    speech: "맑은 하늘이 눈부셔요!",
    pos: { x: 64, y: 22 },
  },
  {
    species_code: "frog",
    species_name: "개구리",
    imagePath: "/animals/frog.png",
    visitor_group: "weather",
    trigger_key: "rainy",
    category: "amphibian",
    habitat: "ground",
    hint: "비(rainy) 날씨일 때 방문",
    speech: "개굴! 비 오는 날이 좋아요.",
    pos: { x: 20, y: 0 },
  },
  {
    species_code: "tree_frog",
    species_name: "청개구리",
    imagePath: "/animals/tree frog.png",
    visitor_group: "weather",
    trigger_key: "rainy",
    category: "amphibian",
    habitat: "ground",
    hint: "비(rainy) 날씨일 때 방문",
    speech: "나뭇잎 위 빗방울이 시원해요!",
    pos: { x: 60, y: 0 },
  },
  {
    species_code: "snail",
    species_name: "달팽이",
    imagePath: "/animals/snail.png",
    visitor_group: "weather",
    trigger_key: "rainy",
    category: "snail",
    habitat: "ground",
    hint: "비(rainy) 날씨일 때 방문",
    speech: "천천히 가도 괜찮아요.",
    pos: { x: 40, y: 0 },
  },
  {
    species_code: "mole",
    species_name: "두더지",
    imagePath: "/animals/mole.png",
    visitor_group: "weather",
    trigger_key: "cloudy_foggy",
    category: "animal",
    habitat: "ground",
    hint: "흐림(cloudy) 또는 안개(foggy) 날씨일 때 방문",
    speech: "땅속에서 잠깐 나왔어요.",
    pos: { x: 70, y: 0 },
  },
  {
    species_code: "little_owl",
    species_name: "작은 올빼미",
    imagePath: "/animals/little owl.png",
    visitor_group: "weather",
    trigger_key: "cloudy_foggy",
    category: "bird",
    habitat: "air",
    hint: "흐림(cloudy) 또는 안개(foggy) 날씨일 때 방문",
    speech: "안개 속에서도 길을 찾아요.",
    pos: { x: 26, y: 28 },
  },
  {
    species_code: "snow_rabbit",
    species_name: "눈토끼",
    imagePath: "/animals/snow rabbit.png",
    visitor_group: "weather",
    trigger_key: "snowy",
    category: "animal",
    habitat: "ground",
    hint: "눈(snowy) 날씨일 때 방문",
    speech: "하얀 눈이 소복이 쌓였어요!",
    pos: { x: 68, y: 0 },
  },
];

export function getEligibleAnimals({
  hasLifeGoal,
  treeStage,
  flowerCount,
  currentWeather,
}: {
  hasLifeGoal: boolean;
  treeStage: number;
  flowerCount: number;
  currentWeather: DiaryWeather;
}): AnimalAssetSpec[] {
  return ANIMAL_CATALOG.filter((a) => {
    if (a.visitor_group === "growth") {
      if (a.trigger_key === "flower_1") return flowerCount >= 1;
      if (a.trigger_key === "flower_3") return flowerCount >= 3;
      if (a.trigger_key === "flower_4") return flowerCount >= 4;
      if (a.trigger_key === "tree_2") return hasLifeGoal && treeStage >= 2;
      if (a.trigger_key === "tree_3") return hasLifeGoal && treeStage >= 3;
      if (a.trigger_key === "tree_5") return hasLifeGoal && treeStage >= 5;
      return false;
    }

    if (a.trigger_key === "cloudy_foggy") {
      return currentWeather === "cloudy" || currentWeather === "foggy";
    }
    return a.trigger_key === currentWeather;
  });
}
