import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminSessionValid } from "@/lib/auth/admin-session";

async function verifyAdmin() {
  const hasAdminCookie = await isAdminSessionValid();
  if (hasAdminCookie) return true;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  return profile?.role === "admin";
}

export async function GET(req: Request) {
  const ok = await verifyAdmin();
  if (!ok) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
  const currencyFilter = url.searchParams.get("currency") ?? "all";
  const reasonFilter = url.searchParams.get("reason") ?? "all";
  const limit = Math.min(100, Math.max(10, Number(url.searchParams.get("limit") ?? 30)));

  const admin = createAdminClient();

  const [{ data: profiles }, { data: wallets }] = await Promise.all([
    admin.from("profiles").select("id, nickname, auth_type, created_at").order("created_at", { ascending: false }),
    admin.from("user_wallets").select("user_id, leaves, branches, updated_at"),
  ]);

  const walletMap = new Map<string, { leaves: number; branches: number }>();
  for (const w of wallets ?? []) {
    walletMap.set(w.user_id, { leaves: w.leaves ?? 0, branches: w.branches ?? 0 });
  }

  const profileMap = new Map<string, { nickname: string; auth_type: string }>();
  const users = (profiles ?? [])
    .map((p) => {
      profileMap.set(p.id, { nickname: p.nickname, auth_type: p.auth_type });
      const w = walletMap.get(p.id) ?? { leaves: 0, branches: 0 };
      return {
        id: p.id,
        nickname: p.nickname,
        auth_type: p.auth_type,
        leaves: w.leaves,
        branches: w.branches,
      };
    })
    .filter((u) => !q || u.nickname.toLowerCase().includes(q) || u.id.toLowerCase().includes(q));

  let txQuery = admin
    .from("currency_transactions")
    .select("id, user_id, currency, delta, reason, note, ref_id, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (currencyFilter === "leaves" || currencyFilter === "branches") {
    txQuery = txQuery.eq("currency", currencyFilter);
  }
  if (reasonFilter !== "all") {
    txQuery = txQuery.eq("reason", reasonFilter);
  }

  const { data: txRows, error: txErr } = await txQuery;
  if (txErr) {
    return NextResponse.json({ error: txErr.message }, { status: 500 });
  }

  const transactions = (txRows ?? [])
    .map((t) => ({
      ...t,
      nickname: profileMap.get(t.user_id)?.nickname ?? t.user_id.slice(0, 8),
    }))
    .filter((t) => !q || t.nickname.toLowerCase().includes(q) || t.user_id.toLowerCase().includes(q));

  return NextResponse.json({ users, transactions });
}

export async function POST(req: Request) {
  const ok = await verifyAdmin();
  if (!ok) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    user_id?: string;
    currency?: "leaves" | "branches";
    action?: "grant" | "deduct";
    amount?: number;
    note?: string;
  } | null;

  if (!body?.user_id || (body.currency !== "leaves" && body.currency !== "branches")) {
    return NextResponse.json({ error: "유효하지 않은 요청입니다." }, { status: 400 });
  }

  const amount = Math.floor(Number(body.amount));
  if (!Number.isFinite(amount) || amount < 1) {
    return NextResponse.json({ error: "수량은 1 이상의 정수여야 합니다." }, { status: 400 });
  }

  const action = body.action === "deduct" ? "deduct" : "grant";
  const delta = action === "grant" ? amount : -amount;
  const reason = action === "grant" ? "admin_grant" : "admin_deduct";

  const admin = createAdminClient();
  const { data: wallet } = await admin
    .from("user_wallets")
    .select("leaves, branches")
    .eq("user_id", body.user_id)
    .maybeSingle();

  const currentLeaves = wallet?.leaves ?? 0;
  const currentBranches = wallet?.branches ?? 0;
  const nextLeaves =
    body.currency === "leaves" ? Math.max(0, currentLeaves + delta) : currentLeaves;
  const nextBranches =
    body.currency === "branches" ? Math.max(0, currentBranches + delta) : currentBranches;

  const { error: upsertErr } = await admin.from("user_wallets").upsert(
    {
      user_id: body.user_id,
      leaves: nextLeaves,
      branches: nextBranches,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  if (upsertErr) {
    return NextResponse.json({ error: upsertErr.message }, { status: 500 });
  }

  const { error: txErr } = await admin.from("currency_transactions").insert({
    user_id: body.user_id,
    currency: body.currency,
    delta,
    reason,
    note: body.note?.trim() || null,
  });

  if (txErr) {
    return NextResponse.json({ error: txErr.message }, { status: 500 });
  }

  return NextResponse.json({
    leaves: nextLeaves,
    branches: nextBranches,
  });
}
