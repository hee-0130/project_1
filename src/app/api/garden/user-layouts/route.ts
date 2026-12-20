import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const layoutItemSchema = z.object({
  animal_key: z.string().trim().min(1).max(120),
  offset_x: z.number().finite(),
  root_sink_px: z.number().finite(),
  scale: z.number().finite().min(0.2).max(4),
  z_index: z.number().int().min(-100).max(500).default(10),
});

const putLayoutsSchema = z.object({
  items: z.array(layoutItemSchema).min(1).max(200),
});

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
    console.error("[garden/user-layouts/GET] 오류:", err);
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

    const now = new Date().toISOString();
    const rows = parsed.data.items.map((item) => ({
      user_id: user.id,
      animal_key: item.animal_key,
      offset_x: item.offset_x,
      root_sink_px: item.root_sink_px,
      scale: item.scale,
      z_index: item.z_index,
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
    console.error("[garden/user-layouts/PUT] 오류:", err);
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
    console.error("[garden/user-layouts/DELETE] 오류:", err);
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
