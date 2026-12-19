export type ShopAnimalCode = "cat" | "dog" | "nine-tailed fox" | "unicorn";

export interface ShopAnimalItem {
  code: ShopAnimalCode;
  name: string;
  description: string;
  imagePath: string;
  currency: "leaves" | "branches";
  price: number;
}

export const CURRENCY_ICONS = {
  leaves: "/cost/leaf.png",
  branches: "/cost/tree%20branch.png",
} as const;

export const SHOP_ANIMALS: ShopAnimalItem[] = [
  {
    code: "cat",
    name: "고양이",
    description: "화원 지면선 위를 살랑살랑 거니는 작은 고양이",
    imagePath: "/cost_animals/cat.png",
    currency: "leaves",
    price: 30,
  },
  {
    code: "dog",
    name: "강아지",
    description: "목표를 향해 달려가는 든든한 친구 강아지",
    imagePath: "/cost_animals/dog.png",
    currency: "leaves",
    price: 40,
  },
  {
    code: "nine-tailed fox",
    name: "구미호",
    description: "아홉 꼬리로 화원을 수호하는 신비로운 구미호",
    imagePath: "/cost_animals/nine-tailed%20fox.png",
    currency: "branches",
    price: 5,
  },
  {
    code: "unicorn",
    name: "유니콘",
    description: "꿈의 화원에 찾아오는 전설 속 유니콘",
    imagePath: "/cost_animals/unicorn.png",
    currency: "branches",
    price: 8,
  },
];
