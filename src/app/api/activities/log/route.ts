import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { ANIMAL_CATALOG, getTreeStageByProgress } from "@/lib/garden/assets";
import { parseAmountFromNote } from "@/lib/garden/amount-parser";

const logSchema = z.object({
  target_type: z.enum(["sub_goal", "hobby"]),
  target_id: z.string().uuid(),
  minutes: z.number().int().min(0).max(1440).optional().default(0),
  note: z.string().max(500).optional().default(""),
  logged_at: z.string().optional(),
  amount: z.number().int().min(0).optional().default(0),
  auto_ledger: z.boolean().optional().default(true),
});

function parseAmount(note: string): number | null {
  const manMatch = note.match(/(\d+(?:\.\d+)?)\s*만\s*원?/);
  if (manMatch) {
    const num = Number(manMatch[1]) * 10000;
    if (Number.isFinite(num) && num > 0) return Math.round(num);
  }
  const wonMatch = note.match(/(\d{1,3}(?:,\d{3})+|\d+)\s*원/);
  if (!wonMatch) return null;
  const num = Number(wonMatch[1].replace(/,/g, ""));
  return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = logSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const { target_type, target_id, minutes, note, logged_at, amount, auto_ledger } =
      parsed.data;
    const detectedAmount =
      amount && amount > 0 ? amount : parseAmountFromNote(note);

    if (minutes <= 0 && (!detectedAmount || detectedAmount <= 0)) {
      return NextResponse.json(
        { error: "투자 시간 또는 투자 금액 중 하나 이상을 입력해 주세요." },
        { status: 400 }
      );
    }

    // 1. sub_goal인 경우 상위 life_goal_id 조회 후 activity_logs 스냅샷 저장
    let snapshotLifeGoalId: string | null = null;
    let prefetchedSub: Record<string, any> | null = null;
    if (target_type === "sub_goal") {
      const { data: sub } = await supabase
        .from("sub_goals")
        .select("*")
        .eq("id", target_id)
        .eq("user_id", user.id)
        .maybeSingle();
      prefetchedSub = sub;
      snapshotLifeGoalId = sub?.life_goal_id ?? null;
    }

    const { error: logErr } = await supabase.from("activity_logs").insert({
      user_id: user.id,
      target_type,
      target_id,
      life_goal_id: snapshotLifeGoalId,
      minutes,
      note: note.trim(),
      detected_amount: detectedAmount,
      logged_at: logged_at ?? new Date().toISOString(),
    });

    if (logErr) {
      return NextResponse.json(
        { error: "활동 기록 저장에 실패했습니다." },
        { status: 500 }
      );
    }

    let updatedTreeStage = 1;
    let hasLifeGoal = false;

    // 2. 대상 및 상위 목표 성장률 재계산
    if (target_type === "sub_goal") {
      const sub = prefetchedSub;

      if (sub) {
        const nextLogged = sub.logged_minutes + minutes;
        const nextProgress = Math.min(
          100,
          Math.round((nextLogged / (sub.target_hours * 60)) * 100)
        );
        await supabase
          .from("sub_goals")
          .update({
            logged_minutes: nextLogged,
            progress: nextProgress,
            is_completed: sub.is_completed || nextProgress >= 100,
            ...(detectedAmount && auto_ledger
              ? { bonus_amount: (sub.bonus_amount ?? 0) + detectedAmount }
              : {}),
          })
          .eq("id", sub.id)
          .eq("user_id", user.id);

        const { data: goal } = await supabase
          .from("life_goals")
          .select("*")
          .eq("id", sub.life_goal_id)
          .eq("user_id", user.id)
          .maybeSingle();

        if (goal) {
          hasLifeGoal = true;
          const nextGoalLogged = goal.logged_minutes + minutes;
          const nextGoalProgress = Math.min(
            100,
            Math.round((nextGoalLogged / (goal.target_hours * 60)) * 100)
          );
          updatedTreeStage = getTreeStageByProgress(nextGoalProgress);

          await supabase
            .from("life_goals")
            .update({
              logged_minutes: nextGoalLogged,
              progress: nextGoalProgress,
              growth_stage: updatedTreeStage,
              ...(nextGoalProgress >= 100 && !goal.completed_at
                ? { completed_at: new Date().toISOString() }
                : {}),
              ...(detectedAmount && auto_ledger
                ? { bonus_amount: (goal.bonus_amount ?? 0) + detectedAmount }
                : {}),
            })
            .eq("id", goal.id)
            .eq("user_id", user.id);
        }
      }
    } else {
      const { data: flower } = await supabase
        .from("hobby_flowers")
        .select("*")
        .eq("id", target_id)
        .eq("user_id", user.id)
        .maybeSingle();

      if (flower) {
        const nextLogged = flower.logged_minutes + minutes;
        const nextProgress = Math.min(
          100,
          Math.round((nextLogged / (flower.target_hours * 60)) * 100)
        );
        await supabase
          .from("hobby_flowers")
          .update({
            logged_minutes: nextLogged,
            progress: nextProgress,
            growth_stage: getTreeStageByProgress(nextProgress),
            ...(detectedAmount && auto_ledger
              ? { bonus_amount: (flower.bonus_amount ?? 0) + detectedAmount }
              : {}),
          })
          .eq("id", flower.id)
          .eq("user_id", user.id);
      }

      const { data: goal } = await supabase
        .from("life_goals")
        .select("growth_stage")
        .eq("user_id", user.id)
        .eq("status", "active")
        .limit(1)
        .maybeSingle();

      if (goal) {
        hasLifeGoal = true;
        updatedTreeStage = goal.growth_stage;
      }
    }

    // 3. 금액 감지 시 개미굴 가계부 자동 반영
    if (detectedAmount !== null && auto_ledger) {
      await supabase.from("ledgers").insert({
        user_id: user.id,
        flow_type: "expense",
        category: target_type === "sub_goal" ? "goal" : "hobby",
        linked_type: target_type === "sub_goal" ? "sub_goal" : "hobby_flower",
        linked_id: target_id,
        source: "activity_auto",
        amount: detectedAmount,
        memo: note.trim(),
        spent_at: new Date().toISOString().slice(0, 10),
      });
    }

    // 4. 성장 조건별 방문객(garden_visitors) 해금 갱신
    const { data: grownFlowers } = await supabase
      .from("hobby_flowers")
      .select("id")
      .eq("user_id", user.id)
      .gt("logged_minutes", 0);

    const grownFlowerCount = grownFlowers?.length ?? 0;

    const eligibleGrowth = ANIMAL_CATALOG.filter((a) => {
      if (a.visitor_group !== "growth") return false;
      if (a.trigger_key === "flower_1") return grownFlowerCount >= 1;
      if (a.trigger_key === "flower_3") return grownFlowerCount >= 3;
      if (a.trigger_key === "flower_4") return grownFlowerCount >= 4;
      if (a.trigger_key === "tree_2") return hasLifeGoal && updatedTreeStage >= 2;
      if (a.trigger_key === "tree_3") return hasLifeGoal && updatedTreeStage >= 3;
      if (a.trigger_key === "tree_5") return hasLifeGoal && updatedTreeStage >= 5;
      return false;
    });

    const { data: existingVisitors } = await supabase
      .from("garden_visitors")
      .select("species_code, is_unlocked")
      .eq("user_id", user.id);

    const unlockedSet = new Set(
      (existingVisitors ?? [])
        .filter((v) => v.is_unlocked)
        .map((v) => v.species_code)
    );

    const newlyUnlocked = eligibleGrowth.filter(
      (a) => !unlockedSet.has(a.species_code)
    );

    if (newlyUnlocked.length > 0) {
      const now = new Date().toISOString();
      await supabase.from("garden_visitors").upsert(
        newlyUnlocked.map((a) => ({
          user_id: user.id,
          species_code: a.species_code,
          species_name: a.species_name,
          visitor_group: a.visitor_group,
          trigger_key: a.trigger_key,
          category: a.category,
          is_unlocked: true,
          unlocked_at: now,
        })),
        { onConflict: "user_id,species_code" }
      );
    }

    return NextResponse.json({
      ok: true,
      detected_amount: detectedAmount,
      newly_unlocked: newlyUnlocked.map((a) => a.species_name),
    });
  } catch (err) {
    console.error("[activities/log] 오류:", err);
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
