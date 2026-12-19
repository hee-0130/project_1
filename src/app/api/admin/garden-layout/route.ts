import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminSessionValid } from "@/lib/auth/admin-session";
import {
  collectFlowerSpeciesFromPublic,
  collectGardenAssetsFromPublic,
  collectTreeSpeciesFromPublic,
} from "@/lib/garden/asset-catalog.server";
import {
  DEFAULT_GARDEN_LAYOUT_PRESET,
  mergeGardenLayoutPreset,
} from "@/lib/garden/layout-presets";

export const dynamic = "force-dynamic";
export const revalidate = 0;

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
  const { data } = await admin
    .from("garden_layout_presets")
    .select("layout_json, updated_at")
    .eq("scope", "global")
    .maybeSingle();

  const preset = data?.layout_json
    ? mergeGardenLayoutPreset(data.layout_json)
    : DEFAULT_GARDEN_LAYOUT_PRESET;

  const assets = collectGardenAssetsFromPublic(preset);
  const flowerSpecies = collectFlowerSpeciesFromPublic();
  const treeSpecies = collectTreeSpeciesFromPublic();

  return NextResponse.json(
    {
      preset,
      assets,
      flowerSpecies,
      treeSpecies,
      updatedAt: data?.updated_at ?? null,
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}

export async function PUT(request: Request) {
  const ok = await verifyAdmin();
  if (!ok) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }

  const body = (await request.json().catch(() => null)) as {
    preset?: unknown;
  } | null;

  if (!body || !body.preset) {
    return NextResponse.json({ error: "preset 데이터가 필요합니다." }, { status: 400 });
  }

  const normalized = mergeGardenLayoutPreset(body.preset);
  const admin = createAdminClient();

  const { data, error } = await admin
    .from("garden_layout_presets")
    .upsert(
      {
        scope: "global",
        layout_json: normalized,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "scope" }
    )
    .select("layout_json, updated_at")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  revalidatePath("/garden");
  revalidatePath("/api/garden/layout");

  return NextResponse.json({
    preset: mergeGardenLayoutPreset(data.layout_json),
    updatedAt: data.updated_at,
  });
}
