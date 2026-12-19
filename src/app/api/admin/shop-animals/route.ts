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

export async function GET() {
  const ok = await verifyAdmin();
  if (!ok) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("shop_animals")
    .select("*")
    .order("sort_order", { ascending: true });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ animals: data ?? [] });
}

export async function PATCH(req: Request) {
  const ok = await verifyAdmin();
  if (!ok) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }

  const bodyJson = await req.json().catch(() => null);
  const animalKey = String(bodyJson?.animal_key ?? "").trim();
  const paymentMode = String(bodyJson?.payment_mode ?? "both");
  const isActive = Boolean(bodyJson?.is_active ?? true);

  if (!animalKey) {
    return NextResponse.json({ error: "animal_key가 필요합니다." }, { status: 400 });
  }
  if (!["leaves_only", "branches_only", "both"].includes(paymentMode)) {
    return NextResponse.json({ error: "잘못된 payment_mode입니다." }, { status: 400 });
  }

  const priceLeaves =
    paymentMode === "branches_only"
      ? 0
      : Math.max(0, Math.floor(Number(bodyJson?.price_leaves) || 0));
  const priceBranches =
    paymentMode === "leaves_only"
      ? 0
      : Math.max(0, Math.floor(Number(bodyJson?.price_branches) || 0));

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("shop_animals")
    .update({
      payment_mode: paymentMode,
      price_leaves: priceLeaves,
      price_branches: priceBranches,
      is_active: isActive,
    })
    .eq("animal_key", animalKey)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ animal: data });
}
