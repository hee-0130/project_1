import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { SHOP_ANIMALS, type ShopAnimalCode } from "@/lib/garden/shop-catalog";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return NextResponse.json({
      isGuest: true,
      wallet: { leaves: 0, branches: 0 },
      ownedAnimals: [],
    });
  }

  const [{ data: wallet }, { data: ownedAnimals }] = await Promise.all([
    supabase
      .from("user_wallets")
      .select("leaves, branches")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("user_animals")
      .select("id, animal_key, purchased_at")
      .eq("user_id", user.id),
  ]);

  const mappedOwned = (ownedAnimals ?? []).map((a) => ({
    id: a.id,
    animal_code: a.animal_key,
    is_equipped: true,
    purchased_at: a.purchased_at,
  }));

  return NextResponse.json({
    isGuest: false,
    wallet: wallet ?? { leaves: 0, branches: 0 },
    ownedAnimals: mappedOwned,
  });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return NextResponse.json(
      { error: "게스트 모드에서는 상점을 이용할 수 없습니다." },
      { status: 403 }
    );
  }

  const bodyJson = await req.json().catch(() => null);
  const action = String(bodyJson?.action ?? "buy");
  const animalCode = String(bodyJson?.animal_code ?? "") as ShopAnimalCode;

  const item = SHOP_ANIMALS.find((a) => a.code === animalCode);
  if (!item) {
    return NextResponse.json(
      { error: "존재하지 않는 동물입니다." },
      { status: 400 }
    );
  }

  if (action === "toggle") {
    const isEquipped = Boolean(bodyJson?.is_equipped);
    const { data, error } = await supabase
      .from("user_shop_animals")
      .update({ is_equipped: isEquipped })
      .eq("user_id", user.id)
      .eq("animal_code", animalCode)
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ animal: data });
  }

  // 구매 처리
  const { data: existing } = await supabase
    .from("user_shop_animals")
    .select("id")
    .eq("user_id", user.id)
    .eq("animal_code", animalCode)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { error: "이미 보유한 동물입니다." },
      { status: 400 }
    );
  }

  const { data: wallet } = await supabase
    .from("user_wallets")
    .select("leaves, branches")
    .eq("user_id", user.id)
    .maybeSingle();

  const currentLeaves = wallet?.leaves ?? 0;
  const currentBranches = wallet?.branches ?? 0;

  if (item.currency === "leaves" && currentLeaves < item.price) {
    return NextResponse.json(
      { error: `나뭇잎이 부족합니다. (필요: ${item.price}개)` },
      { status: 400 }
    );
  }
  if (item.currency === "branches" && currentBranches < item.price) {
    return NextResponse.json(
      { error: `나뭇가지가 부족합니다. (필요: ${item.price}개)` },
      { status: 400 }
    );
  }

  const nextLeaves =
    item.currency === "leaves" ? currentLeaves - item.price : currentLeaves;
  const nextBranches =
    item.currency === "branches"
      ? currentBranches - item.price
      : currentBranches;

  await supabase.from("user_wallets").upsert({
    user_id: user.id,
    leaves: nextLeaves,
    branches: nextBranches,
    updated_at: new Date().toISOString(),
  });

  const { data: purchased, error: insertErr } = await supabase
    .from("user_shop_animals")
    .insert({
      user_id: user.id,
      animal_code: animalCode,
      is_equipped: true,
    })
    .select()
    .single();

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  return NextResponse.json({
    animal: purchased,
    wallet: { leaves: nextLeaves, branches: nextBranches },
  });
}
