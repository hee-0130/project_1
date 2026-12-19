import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      { error: "결제 모듈 연동 준비 중입니다." },
      { status: 403 }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return NextResponse.json(
      { error: "게스트 모드에서는 충전할 수 없습니다." },
      { status: 403 }
    );
  }

  const bodyJson = await req.json().catch(() => null);
  const amountKrw = Math.max(100, Math.floor(Number(bodyJson?.amount_krw) || 1000));
  const requestedBranches = Math.max(
    1,
    Math.floor(Number(bodyJson?.calculated_branches ?? bodyJson?.amount) || 1)
  );

  const admin = createAdminClient();
  const { data: rule } = await admin
    .from("branch_pricing_rules")
    .select("max_branches_per_1000_krw")
    .eq("id", 1)
    .maybeSingle();

  const maxPer1000 = Number(rule?.max_branches_per_1000_krw ?? 2);
  const maxAllowed = Math.max(1, Math.floor((amountKrw / 1000) * maxPer1000));
  const grantedBranches = Math.min(requestedBranches, maxAllowed);

  const { data: wallet } = await admin
    .from("user_wallets")
    .select("leaves, branches")
    .eq("user_id", user.id)
    .maybeSingle();

  const nextBranches = (wallet?.branches ?? 0) + grantedBranches;
  await admin.from("user_wallets").upsert({
    user_id: user.id,
    leaves: wallet?.leaves ?? 0,
    branches: nextBranches,
    updated_at: new Date().toISOString(),
  });

  await admin.from("currency_transactions").insert({
    user_id: user.id,
    currency: "branches",
    delta: grantedBranches,
    reason: "branch_purchase",
    ref_id: `krw_${amountKrw}`,
  });

  return NextResponse.json({
    grantedBranches,
    wallet: { leaves: wallet?.leaves ?? 0, branches: nextBranches },
  });
}
