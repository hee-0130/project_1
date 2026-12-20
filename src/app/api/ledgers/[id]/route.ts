import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { recalculateLinkedTarget } from "@/lib/garden/recalculate";

const updateLedgerSchema = z.object({
  flow_type: z.enum(["income", "expense"]).optional(),
  category: z.enum(["goal", "hobby", "living", "etc"]).optional(),
  linked_type: z
    .enum(["none", "life_goal", "sub_goal", "hobby_flower"])
    .optional(),
  linked_id: z.string().uuid().nullable().optional(),
  amount: z.number().int().min(1).optional(),
  memo: z.string().max(300).optional(),
  spent_at: z.string().optional(),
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

    const body = await request.json();
    const parsed = updateLedgerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const { data: prevLedger } = await supabase
      .from("ledgers")
      .select("linked_type, linked_id")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    const { data: updated, error } = await supabase
      .from("ledgers")
      .update({
        ...parsed.data,
        ...(parsed.data.linked_type === "none" ? { linked_id: null } : {}),
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (error || !updated) {
      return NextResponse.json({ error: "가계부 수정 실패" }, { status: 500 });
    }

    // 자동 연동 항목 수정 시 연결된 activity_logs의 detected_amount 역반영
    if (
      updated.source === "activity_auto" &&
      updated.linked_id &&
      parsed.data.amount !== undefined
    ) {
      const targetType =
        updated.linked_type === "hobby_flower" ? "hobby" : "sub_goal";
      await supabase
        .from("activity_logs")
        .update({ detected_amount: updated.amount })
        .eq("user_id", user.id)
        .eq("target_type", targetType)
        .eq("target_id", updated.linked_id)
        .eq("note", updated.memo);
    }

    if (
      prevLedger &&
      (prevLedger.linked_type !== updated.linked_type ||
        prevLedger.linked_id !== updated.linked_id)
    ) {
      await recalculateLinkedTarget(
        supabase,
        user.id,
        prevLedger.linked_type,
        prevLedger.linked_id
      );
    }
    await recalculateLinkedTarget(
      supabase,
      user.id,
      updated.linked_type,
      updated.linked_id
    );

    return NextResponse.json({ ledger: updated });
  } catch {
    return NextResponse.json({ error: "서버 오류" }, { status: 500 });
  }
}

export async function DELETE(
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

    const { searchParams } = new URL(request.url);
    const clearAmount = searchParams.get("clear_amount") === "1";

    const { data: existing } = await supabase
      .from("ledgers")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    const { error } = await supabase
      .from("ledgers")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: "가계부 삭제 실패" }, { status: 500 });
    }

    if (
      clearAmount &&
      existing &&
      existing.source === "activity_auto" &&
      existing.linked_id
    ) {
      const targetType =
        existing.linked_type === "hobby_flower" ? "hobby" : "sub_goal";
      await supabase
        .from("activity_logs")
        .update({ detected_amount: null })
        .eq("user_id", user.id)
        .eq("target_type", targetType)
        .eq("target_id", existing.linked_id)
        .eq("note", existing.memo);
    }

    if (existing) {
      await recalculateLinkedTarget(
        supabase,
        user.id,
        existing.linked_type,
        existing.linked_id
      );
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "서버 오류" }, { status: 500 });
  }
}
