import fs from "fs";
import path from "path";
import type {
  CollectedGardenAsset,
  GardenAssetKind,
  GardenLayoutPreset,
} from "@/lib/garden/layout-presets";

function toAssetKey(filename: string): string {
  return filename
    .replace(/\.[^.]+$/, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "_");
}

function listPngFiles(dirPath: string): string[] {
  if (!fs.existsSync(dirPath)) return [];
  return fs
    .readdirSync(dirPath, { withFileTypes: true })
    .filter((d) => d.isFile() && /\.(png|webp|svg|jpg|jpeg)$/i.test(d.name))
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));
}

export function collectGardenAssetsFromPublic(
  preset?: GardenLayoutPreset
): CollectedGardenAsset[] {
  const publicDir = path.join(process.cwd(), "public");
  const collected: CollectedGardenAsset[] = [];
  const seenKeys = new Set<string>();

  const addAsset = (item: CollectedGardenAsset) => {
    if (seenKeys.has(item.key)) return;
    seenKeys.add(item.key);
    collected.push(item);
  };

  // 1. 고정 오브젝트 (우체통, 팻말)
  if (fs.existsSync(path.join(publicDir, "mailbox.png"))) {
    addAsset({
      key: "mailbox",
      label: "우체통 (mailbox)",
      imagePath: "/mailbox.png",
      kind: "mailbox",
    });
  }
  if (fs.existsSync(path.join(publicDir, "sign.png"))) {
    addAsset({
      key: "sign",
      label: "팻말 (sign)",
      imagePath: "/sign.png",
      kind: "sign",
    });
  }

  // 2. 일반 동물 & 개미굴 & little bird (public/animals)
  const animalsDir = path.join(publicDir, "animals");
  for (const file of listPngFiles(animalsDir)) {
    const key = toAssetKey(file);
    let kind: GardenAssetKind = "animal";
    if (key === "ant_hill") kind = "ant_hill";
    else if (key === "little_bird") kind = "little_bird";

    addAsset({
      key,
      label: file.replace(/\.[^.]+$/, ""),
      imagePath: encodeURI(`/animals/${file}`),
      kind,
    });
  }

  // 3. 과금 동물 (public/cost_animals)
  const costAnimalsDir = path.join(publicDir, "cost_animals");
  for (const file of listPngFiles(costAnimalsDir)) {
    const key = toAssetKey(file);
    addAsset({
      key,
      label: `${file.replace(/\.[^.]+$/, "")} (과금)`,
      imagePath: encodeURI(`/cost_animals/${file}`),
      kind: "cost_animal",
    });
  }

  // 4. 가계부/목표 보상 동물 (public/household account book)
  const REWARD_ANIMAL_LABELS: Record<string, string> = {
    pig: "돼지 (가계부 목표 보상)",
  };
  const rewardAnimalsDir = path.join(publicDir, "household account book");
  for (const file of listPngFiles(rewardAnimalsDir)) {
    const key = toAssetKey(file);
    addAsset({
      key,
      label: REWARD_ANIMAL_LABELS[key] ?? `${file.replace(/\.[^.]+$/, "")} (목표 보상)`,
      imagePath: encodeURI(`/household account book/${file}`),
      kind: "reward_animal",
    });
  }

  // 5. 미래 과금 동물 예약 슬롯 (preset.assets에 저장된 미생성 슬롯)
  if (preset?.assets) {
    for (const [key, layout] of Object.entries(preset.assets)) {
      if (!seenKeys.has(key) && layout.kind === "cost_animal") {
        addAsset({
          key,
          label: `${key} (예약 과금 동물)`,
          imagePath: "/cost_animals/cat.png",
          kind: "cost_animal",
          isReserved: true,
        });
      }
    }
  }

  return collected;
}

export function collectFlowerSpeciesFromPublic(): string[] {
  const flowerDir = path.join(process.cwd(), "public", "flower");
  if (!fs.existsSync(flowerDir)) return [];
  return fs
    .readdirSync(flowerDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));
}

export function collectTreeSpeciesFromPublic(): string[] {
  const treeDir = path.join(process.cwd(), "public", "tree");
  if (!fs.existsSync(treeDir)) return [];
  return fs
    .readdirSync(treeDir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name.toLowerCase())
    .sort((a, b) => a.localeCompare(b));
}
