import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isAdminSessionValid } from "@/lib/auth/admin-session";

const DEFAULT_TIERS = [
  { amount_krw: 1000, branches: 1 },
  { amount_krw: 3000, branches: 3 },
  { amount_krw: 5000, branches: 6 },
  { amount_krw: 10000, branches: 12 },
];

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return NextResponse.json({
      isGuest: true,
      tiers: DEFAULT_TIERS,
      rate_mode: "tier",
      custom_branches_per_1000: 1,
    });
  }

  const { data } = await supabase
    .from("branch_conversion_prefs")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  return NextResponse.json({
    isGuest: false,
    tiers: Array.isArray(data?.custom_tiers_json)
      ? data.custom_tiers_json
      : DEFAULT_TIERS,
    rate_mode: data?.rate_mode ?? "tier",
    custom_branches_per_1000: data?.custom_branches_per_1000 ?? 1,
  });
}

export async function PUT(req: Request) {
  const hasAdminCookie = await isAdminSessionValid();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let isAdmin = hasAdminCookie;
  if (!isAdmin && user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .single();
    isAdmin = profile?.role === "admin";
  }

  if (!isAdmin) {
    return NextResponse.json(
      { error: "관리자 권한이 필요합니다." },
      { status: 403 }
    );
  }

  const bodyJson = await req.json().catch(() => null);
  const rawTiers = Array.isArray(bodyJson?.tiers) ? bodyJson.tiers : DEFAULT_TIERS;
  const tiers = rawTiers
    .map((t: { amount_krw?: unknown; branches?: unknown }) => ({
      amount_krw: Math.max(100, Math.floor(Number(t?.amount_krw) || 0)),
      branches: Math.max(1, Math.floor(Number(t?.branches) || 0)),
    }))
    .slice(0, 10);

  const { data, error } = await supabase
    .from("branch_conversion_prefs")
    .upsert({
      user_id: user?.id ?? "admin",
      custom_tiers_json: tiers,
      rate_mode: bodyJson?.rate_mode === "custom_ratio" ? "custom_ratio" : "tier",
      custom_branches_per_1000: Number(bodyJson?.custom_branches_per_1000) || 1,
      updated_at: new Date().toISOString(),
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ prefs: data });
}
