import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const putSavingsGoalSchema = z.object({
  title: z.string().trim().min(1).max(80).default("돼지저금통 목표"),
  target_amount: z.number().finite().positive("목표 금액은 0보다 커야 합니다."),
});

async function computeSavedAmount(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
): Promise<number> {
  const { data: rows } = await supabase
    .from("ledgers")
    .select("amount, category")
    .eq("user_id", userId)
    .in("category", ["saving", "저금"]);

  return (rows ?? []).reduce((sum, r) => sum + Number(r.amount ?? 0), 0);
}

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const [{ data: goal }, savedAmount, { data: pigRow }] = await Promise.all([
      supabase
        .from("savings_goals")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),
      computeSavedAmount(supabase, user.id),
      supabase
        .from("user_animals")
        .select("species_code")
        .eq("user_id", user.id)
        .eq("species_code", "pig")
        .maybeSingle(),
    ]);

    const targetAmount = Number(goal?.target_amount ?? 100000);
    const remainingAmount = Math.max(targetAmount - savedAmount, 0);
    const progressPct = Math.min(
      100,
      Math.floor((savedAmount / Math.max(1, targetAmount)) * 100)
    );
    const isUnlocked = Boolean(goal?.unlocked_at || pigRow);

    return NextResponse.json({
      title: goal?.title ?? "돼지저금통 목표",
      target_amount: targetAmount,
      reward_animal_key: goal?.reward_animal_key ?? "pig",
      unlocked_at: goal?.unlocked_at ?? null,
      saved_amount: savedAmount,
      remaining_amount: remainingAmount,
      progress_pct: progressPct,
      is_unlocked: isUnlocked,
    });
  } catch (err) {
    console.error("[ledgers/savings-goal/GET] 오류:", err);
    return NextResponse.json(
      { error: "저금 목표를 불러오지 못했습니다." },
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
    const parsed = putSavingsGoalSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const [{ data: existing }, savedAmount, { data: pigRow }] =
      await Promise.all([
        supabase
          .from("savings_goals")
          .select("unlocked_at")
          .eq("user_id", user.id)
          .maybeSingle(),
        computeSavedAmount(supabase, user.id),
        supabase
          .from("user_animals")
          .select("species_code")
          .eq("user_id", user.id)
          .eq("species_code", "pig")
          .maybeSingle(),
      ]);

    const now = new Date().toISOString();
    const shouldUnlock =
      Boolean(existing?.unlocked_at || pigRow) ||
      savedAmount >= parsed.data.target_amount;
    const nextUnlockedAt = existing?.unlocked_at ?? (shouldUnlock ? now : null);

    const { error: upsertErr } = await supabase.from("savings_goals").upsert(
      {
        user_id: user.id,
        title: parsed.data.title,
        target_amount: parsed.data.target_amount,
        reward_animal_key: "pig",
        unlocked_at: nextUnlockedAt,
        updated_at: now,
      },
      { onConflict: "user_id" }
    );

    if (upsertErr) {
      return NextResponse.json(
        { error: "저금 목표 저장에 실패했습니다." },
        { status: 500 }
      );
    }

    if (shouldUnlock && !pigRow) {
      await supabase.from("user_animals").upsert(
        {
          user_id: user.id,
          species_code: "pig",
          unlocked_at: now,
        },
        { onConflict: "user_id,species_code" }
      );
    }

    const remainingAmount = Math.max(parsed.data.target_amount - savedAmount, 0);
    const progressPct = Math.min(
      100,
      Math.floor((savedAmount / Math.max(1, parsed.data.target_amount)) * 100)
    );

    return NextResponse.json({
      ok: true,
      title: parsed.data.title,
      target_amount: parsed.data.target_amount,
      saved_amount: savedAmount,
      remaining_amount: remainingAmount,
      progress_pct: progressPct,
      is_unlocked: shouldUnlock,
      unlocked_at: nextUnlockedAt,
    });
  } catch (err) {
    console.error("[ledgers/savings-goal/PUT] 오류:", err);
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
