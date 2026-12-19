import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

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

  const body = (await req.json().catch(() => null)) as {
    paymentKey?: unknown;
    orderId?: unknown;
    amount?: unknown;
  } | null;

  const paymentKey = String(body?.paymentKey ?? "").trim();
  const orderId = String(body?.orderId ?? "").trim();
  const amount = Number(body?.amount);

  if (!paymentKey || !orderId || !Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json(
      { error: "결제 승인에 필요한 정보(paymentKey, orderId, amount)가 올바르지 않습니다." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: order, error: orderErr } = await admin
    .from("branch_topup_orders")
    .select("*")
    .eq("order_id", orderId)
    .maybeSingle();

  if (orderErr || !order) {
    return NextResponse.json(
      { error: "주문 정보를 찾을 수 없습니다." },
      { status: 404 }
    );
  }

  if (order.user_id !== user.id) {
    return NextResponse.json(
      { error: "본인의 주문만 승인할 수 있습니다." },
      { status: 403 }
    );
  }

  if (order.amount_krw !== amount) {
    return NextResponse.json(
      { error: "결제 금액이 주문 금액과 일치하지 않습니다." },
      { status: 400 }
    );
  }

  // 멱등성 보장: 이미 paid 상태면 중복 지급 없이 현재 잔액 반환
  if (order.status === "paid") {
    const { data: wallet } = await admin
      .from("user_wallets")
      .select("leaves, branches")
      .eq("user_id", user.id)
      .maybeSingle();

    return NextResponse.json({
      ok: true,
      alreadyPaid: true,
      grantedBranches: order.granted_branches ?? order.quoted_branches,
      wallet: wallet ?? { leaves: 0, branches: 0 },
    });
  }

  const secretKey = process.env.TOSS_SECRET_KEY ?? "";
  const isTestMode =
    process.env.NODE_ENV !== "production" || secretKey.startsWith("test_");

  let tossJson: Record<string, unknown> = {
    testMode: true,
    paymentKey,
    orderId,
    totalAmount: amount,
  };

  if (!isTestMode) {
    if (!secretKey) {
      return NextResponse.json(
        { error: "TOSS_SECRET_KEY가 설정되지 않았습니다." },
        { status: 500 }
      );
    }

    const basicToken = Buffer.from(`${secretKey}:`).toString("base64");
    const tossRes = await fetch("https://api.tosspayments.com/v1/payments/confirm", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        paymentKey,
        orderId,
        amount,
      }),
    });

    tossJson = await tossRes.json().catch(() => ({}));

    if (!tossRes.ok) {
      await admin
        .from("branch_topup_orders")
        .update({
          status: "failed",
          raw_response: tossJson,
        })
        .eq("order_id", orderId);

      return NextResponse.json(
        {
          error: (tossJson?.message as string) ?? "토스페이먼츠 결제 승인에 실패했습니다.",
          code: (tossJson?.code as string) ?? "TOSS_CONFIRM_FAILED",
        },
        { status: tossRes.status || 400 }
      );
    }
  }

  const grantedBranches = Number(order.granted_branches ?? order.quoted_branches);

  await admin
    .from("branch_topup_orders")
    .update({
      status: "paid",
      payment_key: paymentKey,
      paid_at: new Date().toISOString(),
      granted_branches: grantedBranches,
      raw_response: tossJson,
    })
    .eq("order_id", orderId);

  const { data: wallet } = await admin
    .from("user_wallets")
    .select("leaves, branches")
    .eq("user_id", user.id)
    .maybeSingle();

  const nextLeaves = wallet?.leaves ?? 0;
  const nextBranches = (wallet?.branches ?? 0) + grantedBranches;

  await admin.from("user_wallets").upsert({
    user_id: user.id,
    leaves: nextLeaves,
    branches: nextBranches,
    updated_at: new Date().toISOString(),
  });

  await admin.from("currency_transactions").insert({
    user_id: user.id,
    currency: "branches",
    delta: grantedBranches,
    reason: "branch_purchase",
    ref_id: orderId,
  });

  return NextResponse.json({
    ok: true,
    grantedBranches,
    wallet: { leaves: nextLeaves, branches: nextBranches },
  });
}
