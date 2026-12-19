import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  DEFAULT_GARDEN_LAYOUT_PRESET,
  mergeGardenLayoutPreset,
} from "@/lib/garden/layout-presets";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("garden_layout_presets")
      .select("layout_json, updated_at")
      .eq("scope", "global")
      .maybeSingle();

    const preset = data?.layout_json
      ? mergeGardenLayoutPreset(data.layout_json)
      : DEFAULT_GARDEN_LAYOUT_PRESET;

    return NextResponse.json(
      {
        preset,
        updatedAt: data?.updated_at ?? null,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      }
    );
  } catch {
    return NextResponse.json({
      preset: DEFAULT_GARDEN_LAYOUT_PRESET,
      updatedAt: null,
    });
  }
}
