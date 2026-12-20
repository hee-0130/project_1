import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminSessionValid } from "@/lib/auth/admin-session";

const createShopAnimalSchema = z.object({
  animal_key: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]+$/, "영문 소문자, 숫자, 언더스코어(_)만 사용할 수 있습니다.")
    .min(1)
    .max(60),
  name_ko: z.string().trim().min(1, "한글 이름을 입력해 주세요.").max(60),
  image_path: z
    .string()
    .trim()
    .min(1, "이미지 경로를 선택하거나 업로드해 주세요.")
    .refine(
      (v) => v.startsWith("/") || v.startsWith("https://") || v.startsWith("http://"),
      "유효하지 않은 이미지 경로입니다."
    ),
  payment_mode: z.enum(["leaves_only", "branches_only", "both"]).default("both"),
  price_leaves: z.number().int().min(0).default(0),
  price_branches: z.number().int().min(0).default(0),
  sort_order: z.number().int().min(0).optional(),
  is_active: z.boolean().default(true),
});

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

export async function POST(req: Request) {
  const ok = await verifyAdmin();
  if (!ok) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 401 });
  }

  const bodyJson = await req.json().catch(() => null);
  const parsed = createShopAnimalSchema.safeParse(bodyJson);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." },
      { status: 400 }
    );
  }

  const {
    animal_key,
    name_ko,
    image_path,
    payment_mode,
    price_leaves,
    price_branches,
    sort_order,
    is_active,
  } = parsed.data;

  const admin = createAdminClient();

  const { data: dup } = await admin
    .from("shop_animals")
    .select("animal_key")
    .eq("animal_key", animal_key)
    .maybeSingle();

  if (dup) {
    return NextResponse.json(
      { error: `이미 존재하는 동물 키('${animal_key}')입니다.` },
      { status: 409 }
    );
  }

  let resolvedSortOrder = sort_order;
  if (resolvedSortOrder === undefined) {
    const { data: maxRow } = await admin
      .from("shop_animals")
      .select("sort_order")
      .order("sort_order", { ascending: false })
      .limit(1)
      .maybeSingle();
    resolvedSortOrder = (maxRow?.sort_order ?? 0) + 10;
  }

  const resolvedLeaves = payment_mode === "branches_only" ? 0 : price_leaves;
  const resolvedBranches = payment_mode === "leaves_only" ? 0 : price_branches;

  const { data: created, error } = await admin
    .from("shop_animals")
    .insert({
      animal_key,
      name_ko,
      image_path,
      payment_mode,
      price_leaves: resolvedLeaves,
      price_branches: resolvedBranches,
      sort_order: resolvedSortOrder,
      is_active,
    })
    .select()
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message ?? "새 동물 추가에 실패했습니다." },
      { status: 500 }
    );
  }

  await admin.from("admin_audit_logs").insert({
    action: "shop_animal_create",
    target_id: animal_key,
    after_json: created,
  });

  return NextResponse.json({ ok: true, animal: created }, { status: 201 });
}
