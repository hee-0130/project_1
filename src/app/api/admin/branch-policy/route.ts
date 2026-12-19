import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminSessionValid } from "@/lib/auth/admin-session";

async function verifyAdmin() {
  const hasAdminCookie = await isAdminSessionValid();
  if (hasAdminCookie) return "admin";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  return profile?.role === "admin" ? user.id : null;
}

export async function GET() {
  const adminId = await verifyAdmin();
  if (!adminId) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data } = await admin
    .from("branch_pricing_rules")
    .select("*")
    .limit(1)
    .maybeSingle();

  return NextResponse.json({
    policy: data ?? {
      id: 1,
      default_branches_per_1000_krw: 1,
      max_branches_per_1000_krw: 2,
      min_amount_krw: 1000,
      max_single_amount_krw: 100000,
    },
  });
}

export async function PUT(req: Request) {
  const adminId = await verifyAdmin();
  if (!adminId) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }

  const body = (await req.json().catch(() => null)) as {
    default_branches_per_1000_krw?: number;
    max_branches_per_1000_krw?: number;
    min_amount_krw?: number;
    max_single_amount_krw?: number;
  } | null;

  if (!body) {
    return NextResponse.json({ error: "요청 데이터가 필요합니다." }, { status: 400 });
  }

  const defaultRatio = Math.max(0.1, Number(body.default_branches_per_1000_krw) || 1);
  const maxRatio = Math.max(defaultRatio, Number(body.max_branches_per_1000_krw) || 2);
  const minAmount = Math.max(100, Math.floor(Number(body.min_amount_krw) || 1000));
  const maxAmount = Math.max(minAmount, Math.floor(Number(body.max_single_amount_krw) || 100000));

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("branch_pricing_rules")
    .select("*")
    .limit(1)
    .maybeSingle();

  const targetId = existing?.id ?? 1;
  const nextValues = {
    default_branches_per_1000_krw: defaultRatio,
    max_branches_per_1000_krw: maxRatio,
    min_amount_krw: minAmount,
    max_single_amount_krw: maxAmount,
    updated_at: new Date().toISOString(),
    updated_by: adminId,
  };

  const { data: saved, error } = await admin
    .from("branch_pricing_rules")
    .upsert({ id: targetId, ...nextValues }, { onConflict: "id" })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  await admin.from("admin_audit_logs").insert({
    admin_id: adminId,
    action: "branch_policy_update",
    target_type: "policy",
    target_id: String(targetId),
    before_json: existing ?? null,
    after_json: saved,
  });

  return NextResponse.json({ policy: saved });
}
