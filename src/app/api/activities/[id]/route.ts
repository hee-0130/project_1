import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { parseAmountFromNote } from "@/lib/garden/amount-parser";
import {
  recalculateHobbyFlower,
  recalculateSubGoalAndLifeGoal,
} from "@/lib/garden/recalculate";

const patchActivitySchema = z.object({
  minutes: z.number().int().min(0).max(1440),
  note: z.string().max(500).optional().default(""),
  detected_amount: z.number().int().min(0).nullable().optional(),
  amount: z.number().int().min(0).nullable().optional(),
  logged_at: z.string().optional(),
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
    const parsed = patchActivitySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const { data: existing, error: fetchErr } = await supabase
      .from("activity_logs")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json(
        { error: "활동 기록을 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const trimmedNote = parsed.data.note.trim();
    const rawAmt =
      parsed.data.detected_amount !== undefined
        ? parsed.data.detected_amount
        : parsed.data.amount;
    const nextAmount =
      rawAmt !== undefined
        ? rawAmt && rawAmt > 0
          ? rawAmt
          : null
        : parseAmountFromNote(trimmedNote);
    const nextLoggedAt = parsed.data.logged_at ?? existing.logged_at;

    if (parsed.data.minutes <= 0 && (!nextAmount || nextAmount <= 0)) {
      return NextResponse.json(
        { error: "투자 시간 또는 투자 금액 중 하나 이상을 입력해 주세요." },
        { status: 400 }
      );
    }

    const { data: updated, error: updateErr } = await supabase
      .from("activity_logs")
      .update({
        minutes: parsed.data.minutes,
        note: trimmedNote,
        detected_amount: nextAmount,
        logged_at: nextLoggedAt,
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateErr || !updated) {
      return NextResponse.json(
        { error: "활동 기록 수정에 실패했습니다." },
        { status: 500 }
      );
    }

    // 연동된 자동 가계부(activity_auto) 동기화
    if (existing.detected_amount && existing.detected_amount > 0) {
      const { data: matchedLedgers } = await supabase
        .from("ledgers")
        .select("id")
        .eq("user_id", user.id)
        .eq("source", "activity_auto")
        .eq("linked_id", existing.target_id)
        .eq("amount", existing.detected_amount)
        .eq("memo", existing.note ?? "")
        .limit(1);

      const matchedId = matchedLedgers?.[0]?.id;
      if (matchedId) {
        if (nextAmount && nextAmount > 0) {
          await supabase
            .from("ledgers")
            .update({
              amount: nextAmount,
              memo: trimmedNote,
              spent_at: String(nextLoggedAt).slice(0, 10),
            })
            .eq("id", matchedId)
            .eq("user_id", user.id);
        } else {
          await supabase
            .from("ledgers")
            .delete()
            .eq("id", matchedId)
            .eq("user_id", user.id);
        }
      }
    }

    if (existing.target_type === "sub_goal") {
      await recalculateSubGoalAndLifeGoal(supabase, user.id, existing.target_id);
    } else {
      await recalculateHobbyFlower(supabase, user.id, existing.target_id);
    }

    return NextResponse.json({ ok: true, log: updated });
  } catch (err) {
    console.error("[activities/PATCH] 오류:", err);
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
    const ledgerMode = url.searchParams.get("ledgerMode") === "unlink" ? "unlink" : "delete";
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const { data: existing, error: fetchErr } = await supabase
      .from("activity_logs")
      .select("*")
      .eq("id", id)
      .eq("user_id", user.id)
      .maybeSingle();

    if (fetchErr || !existing) {
      return NextResponse.json(
        { error: "활동 기록을 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const { error: delErr } = await supabase
      .from("activity_logs")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (delErr) {
      return NextResponse.json(
        { error: "활동 기록 삭제에 실패했습니다." },
        { status: 500 }
      );
    }

    if (existing.detected_amount && existing.detected_amount > 0) {
      const { data: matchedLedgers } = await supabase
        .from("ledgers")
        .select("id")
        .eq("user_id", user.id)
        .eq("source", "activity_auto")
        .eq("linked_id", existing.target_id)
        .eq("amount", existing.detected_amount)
        .eq("memo", existing.note ?? "")
        .limit(1);

      const matchedId = matchedLedgers?.[0]?.id;
      if (matchedId) {
        if (ledgerMode === "unlink") {
          await supabase
            .from("ledgers")
            .update({ source: "manual", linked_id: null })
            .eq("id", matchedId)
            .eq("user_id", user.id);
        } else {
          await supabase
            .from("ledgers")
            .delete()
            .eq("id", matchedId)
            .eq("user_id", user.id);
        }
      }
    }

    if (existing.target_type === "sub_goal") {
      await recalculateSubGoalAndLifeGoal(supabase, user.id, existing.target_id);
    } else {
      await recalculateHobbyFlower(supabase, user.id, existing.target_id);
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[activities/DELETE] 오류:", err);
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
