import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ANIMAL_CATALOG } from "@/lib/garden/assets";

const layoutItemSchema = z.object({
  animal_key: z.string().trim().min(1).max(120),
  offset_x: z.number().finite(),
  root_sink_px: z.number().finite(),
  scale: z.number().finite(),
  z_index: z.number().int().default(10),
});

const putLayoutsSchema = z.object({
  items: z.array(layoutItemSchema).min(1).max(200),
});

const clamp = (val: number, min: number, max: number) =>
  Math.min(max, Math.max(min, val));

const ANIMAL_CODE_SET = new Set(ANIMAL_CATALOG.map((a) => a.species_code));

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("user_animal_layouts")
      .select("animal_key, offset_x, root_sink_px, scale, z_index, updated_at")
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json(
        { error: "개인 화원 배치를 불러오지 못했습니다." },
        { status: 500 }
      );
    }

    return NextResponse.json({ items: data ?? [] });
  } catch (err) {
    console.error("[garden/animal-layouts/GET] 오류:", err);
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = putLayoutsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    // 동물 항목에 한해 해금/보유 여부 검증
    const animalItems = parsed.data.items.filter(
      (item) => ANIMAL_CODE_SET.has(item.animal_key) || item.animal_key === "pig"
    );
    if (animalItems.length > 0) {
      const [{ data: visitors }, { data: shopAnimals }, { data: savingsGoal }] =
        await Promise.all([
          supabase
            .from("garden_visitors")
            .select("species_code, is_unlocked")
            .eq("user_id", user.id)
            .eq("is_unlocked", true),
          supabase
            .from("user_animals")
            .select("species_code")
            .eq("user_id", user.id),
          supabase
            .from("savings_goals")
            .select("unlocked_at")
            .eq("user_id", user.id)
            .maybeSingle(),
        ]);

      const ownedSet = new Set<string>([
        ...(visitors ?? []).map((v) => v.species_code),
        ...(shopAnimals ?? []).map((a) => a.species_code),
        ...(savingsGoal?.unlocked_at ? ["pig"] : []),
      ]);

      const unauthorized = animalItems.find(
        (item) => !ownedSet.has(item.animal_key)
      );
      if (unauthorized) {
        return NextResponse.json(
          { error: `해금되지 않은 동물(${unauthorized.animal_key})은 배치할 수 없습니다.` },
          { status: 403 }
        );
      }
    }

    const now = new Date().toISOString();
    const rows = parsed.data.items.map((item) => ({
      user_id: user.id,
      animal_key: item.animal_key,
      offset_x: clamp(item.offset_x, -600, 600),
      root_sink_px: clamp(item.root_sink_px, -150, 390),
      scale: clamp(item.scale, 0.3, 3.0),
      z_index: Math.round(clamp(item.z_index, -100, 500)),
      updated_at: now,
    }));

    const { error } = await supabase
      .from("user_animal_layouts")
      .upsert(rows, { onConflict: "user_id,animal_key" });

    if (error) {
      return NextResponse.json(
        { error: "개인 화원 배치 저장에 실패했습니다." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, count: rows.length });
  } catch (err) {
    console.error("[garden/animal-layouts/PUT] 오류:", err);
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const url = new URL(request.url);
    const animalKey = url.searchParams.get("animal_key");

    let query = supabase
      .from("user_animal_layouts")
      .delete()
      .eq("user_id", user.id);

    if (animalKey) {
      query = query.eq("animal_key", animalKey);
    }

    const { error } = await query;
    if (error) {
      return NextResponse.json(
        { error: "개인 화원 배치 초기화에 실패했습니다." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[garden/animal-layouts/DELETE] 오류:", err);
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
