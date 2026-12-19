import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

interface TierRule {
  amount_krw?: number;
  branches?: number;
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json(
      { error: "로그인이 필요합니다." },
      { status: 401 }
    );
  }

  const authType: "google" | "guest" = user.is_anonymous ? "guest" : "google";

  const body = (await req.json().catch(() => null)) as {
    amount_krw?: unknown;
    custom_tiers_json?: unknown;
    rate_mode?: unknown;
    custom_branches_per_1000?: unknown;
  } | null;

  const amountKrw = Math.floor(Number(body?.amount_krw));
  if (!Number.isFinite(amountKrw) || amountKrw <= 0) {
    return NextResponse.json(
      { error: "올바른 결제 금액을 입력해 주세요." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: rule } = await admin
    .from("branch_pricing_rules")
    .select(
      "default_branches_per_1000_krw, max_branches_per_1000_krw, min_amount_krw, max_single_amount_krw"
    )
    .eq("id", 1)
    .maybeSingle();

  const minAmount = Number(rule?.min_amount_krw ?? 1000);
  const maxSingleAmount = Number(rule?.max_single_amount_krw ?? 500000);
  const defaultPer1000 = Number(rule?.default_branches_per_1000_krw ?? 1);
  const maxPer1000 = Number(rule?.max_branches_per_1000_krw ?? 2);

  if (amountKrw < minAmount || amountKrw > maxSingleAmount) {
    return NextResponse.json(
      {
        error: `결제 금액은 ${minAmount.toLocaleString("ko-KR")}원 ~ ${maxSingleAmount.toLocaleString("ko-KR")}원 범위여야 합니다.`,
      },
      { status: 400 }
    );
  }

  let rawBranches = Math.floor((amountKrw / 1000) * defaultPer1000);

  if (body?.rate_mode === "custom_tiers" && Array.isArray(body.custom_tiers_json)) {
    const matched = (body.custom_tiers_json as TierRule[]).find(
      (t) => Number(t?.amount_krw) === amountKrw && Number(t?.branches) > 0
    );
    if (matched) {
      rawBranches = Math.floor(Number(matched.branches));
    }
  } else if (
    body?.rate_mode === "custom_rate" &&
    Number.isFinite(Number(body?.custom_branches_per_1000)) &&
    Number(body?.custom_branches_per_1000) > 0
  ) {
    rawBranches = Math.floor(
      (amountKrw / 1000) * Number(body.custom_branches_per_1000)
    );
  }

  const maxAllowed = Math.max(1, Math.floor((amountKrw / 1000) * maxPer1000));
  const quotedBranches = Math.max(1, Math.min(rawBranches, maxAllowed));

  const orderId = `BRANCH_${Date.now()}_${crypto.randomUUID().slice(0, 8)}`;

  const { error: insertErr } = await admin.from("branch_topup_orders").insert({
    order_id: orderId,
    user_id: user.id,
    auth_type: authType,
    amount_krw: amountKrw,
    quoted_branches: quotedBranches,
    status: "pending",
  });

  if (insertErr) {
    return NextResponse.json(
      { error: "주문 생성에 실패했습니다." },
      { status: 500 }
    );
  }

  return NextResponse.json({
    orderId,
    amount: amountKrw,
    orderName: `나뭇가지 ${quotedBranches}개 충전`,
    quotedBranches,
    customerKey: user.id,
  });
}
