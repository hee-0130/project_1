import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import {
  recalculateLifeGoal,
  recalculateSubGoalAndLifeGoal,
} from "@/lib/garden/recalculate";

const patchSubGoalSchema = z.object({
  title: z.string().trim().min(1, "세부 목표 이름을 입력해 주세요.").max(120),
  target_hours: z.number().int().min(1).max(10000),
  branch_slot: z.number().int().min(1).max(8).optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = patchSubGoalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const { data: existing, error: fetchErr } = await supabase
      .from("sub_goals")
      .select("id, life_goal_id")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json(
        { error: "세부 목표를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const { error: updateErr } = await supabase
      .from("sub_goals")
      .update({
        title: parsed.data.title,
        target_hours: parsed.data.target_hours,
        ...(parsed.data.branch_slot !== undefined
          ? { branch_slot: parsed.data.branch_slot }
          : {}),
      })
      .eq("id", id)
      .eq("user_id", user.id);

    if (updateErr) {
      return NextResponse.json(
        { error: "세부 목표 수정에 실패했습니다." },
        { status: 500 }
      );
    }

    await recalculateSubGoalAndLifeGoal(supabase, user.id, id);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[sub-goals/PATCH] 오류:", err);
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const ledgerMode = url.searchParams.get("ledgerMode") === "delete" ? "delete" : "unlink";
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const { data: existing, error: fetchErr } = await supabase
      .from("sub_goals")
      .select("id, life_goal_id")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json(
        { error: "세부 목표를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    if (ledgerMode === "delete") {
      await supabase
        .from("ledgers")
        .delete()
        .eq("user_id", user.id)
        .eq("linked_type", "sub_goal")
        .eq("linked_id", id);
    } else {
      await supabase
        .from("ledgers")
        .update({ linked_type: "none", linked_id: null, source: "manual" })
        .eq("user_id", user.id)
        .eq("linked_type", "sub_goal")
        .eq("linked_id", id);
    }

    await supabase
      .from("activity_logs")
      .delete()
      .eq("user_id", user.id)
      .eq("target_type", "sub_goal")
      .eq("target_id", id);

    const { error: delErr } = await supabase
      .from("sub_goals")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (delErr) {
      return NextResponse.json(
        { error: "세부 목표 삭제에 실패했습니다." },
        { status: 500 }
      );
    }

    if (existing.life_goal_id) {
      await recalculateLifeGoal(supabase, user.id, existing.life_goal_id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[sub-goals/DELETE] 오류:", err);
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
