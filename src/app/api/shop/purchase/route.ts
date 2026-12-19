import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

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
  const animalKey = String(bodyJson?.animal_key ?? "").trim();
  const currency =
    bodyJson?.currency === "branches" ? "branches" : "leaves";

  const admin = createAdminClient();
  const { data: item, error: itemErr } = await admin
    .from("shop_animals")
    .select("*")
    .eq("animal_key", animalKey)
    .maybeSingle();

  if (itemErr || !item || !item.is_active) {
    return NextResponse.json(
      { error: "현재 구매할 수 없는 동물입니다." },
      { status: 400 }
    );
  }

  if (
    (item.payment_mode === "leaves_only" && currency !== "leaves") ||
    (item.payment_mode === "branches_only" && currency !== "branches")
  ) {
    return NextResponse.json(
      { error: "허용되지 않은 결제 재화입니다." },
      { status: 400 }
    );
  }

  const price =
    currency === "leaves" ? item.price_leaves : item.price_branches;
  if (price < 0) {
    return NextResponse.json(
      { error: "잘못된 가격 설정입니다." },
      { status: 400 }
    );
  }

  const { data: existing } = await admin
    .from("user_animals")
    .select("id")
    .eq("user_id", user.id)
    .eq("animal_key", animalKey)
    .maybeSingle();

  if (existing) {
    return NextResponse.json(
      { error: "이미 보유한 동물입니다." },
      { status: 400 }
    );
  }

  const { data: wallet } = await admin
    .from("user_wallets")
    .select("leaves, branches")
    .eq("user_id", user.id)
    .maybeSingle();

  const currentLeaves = wallet?.leaves ?? 0;
  const currentBranches = wallet?.branches ?? 0;

  if (currency === "leaves" && currentLeaves < price) {
    return NextResponse.json(
      { error: `나뭇잎이 부족합니다. (필요: ${price}개)` },
      { status: 400 }
    );
  }
  if (currency === "branches" && currentBranches < price) {
    return NextResponse.json(
      { error: `나뭇가지가 부족합니다. (필요: ${price}개)` },
      { status: 400 }
    );
  }

  const nextLeaves =
    currency === "leaves" ? currentLeaves - price : currentLeaves;
  const nextBranches =
    currency === "branches" ? currentBranches - price : currentBranches;

  await admin.from("user_wallets").upsert({
    user_id: user.id,
    leaves: nextLeaves,
    branches: nextBranches,
    updated_at: new Date().toISOString(),
  });

  const { data: purchased, error: insertErr } = await admin
    .from("user_animals")
    .insert({
      user_id: user.id,
      animal_key: animalKey,
      purchased_with: currency,
    })
    .select()
    .single();

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  await admin.from("currency_transactions").insert({
    user_id: user.id,
    currency,
    delta: -price,
    reason: "animal_purchase",
    ref_id: animalKey,
  });

  return NextResponse.json({
    animal: {
      id: purchased.id,
      animal_code: purchased.animal_key,
      is_equipped: true,
      purchased_at: purchased.purchased_at,
    },
    wallet: { leaves: nextLeaves, branches: nextBranches },
  });
}
