import type { SupabaseClient } from "@supabase/supabase-js";
import { getTreeStageByProgress } from "@/lib/garden/assets";
import {
  computeProgressWithInvestment,
  FLOWER_INVESTMENT_CAP_PERCENT,
  TREE_INVESTMENT_CAP_PERCENT,
} from "@/lib/garden/investment-progress";

type LinkedTargetType = "life_goal" | "sub_goal" | "hobby_flower";

async function sumTargetInvestmentAmount(
  supabase: SupabaseClient,
  userId: string,
  linkedType: LinkedTargetType,
  linkedId: string,
  activityLogs: Array<{ id: string; detected_amount: number | null; note?: string | null }>
): Promise<number> {
  // 1) ledgers 중 flow_type='expense' AND category in ('goal', 'hobby') AND 해당 대상에 연결된 행의 amount 합계
  const { data: linkedLedgers } = await supabase
    .from("ledgers")
    .select("amount, source, memo")
    .eq("user_id", userId)
    .eq("flow_type", "expense")
    .in("category", ["goal", "hobby"])
    .eq("linked_type", linkedType)
    .eq("linked_id", linkedId);

  const ledgerRows = linkedLedgers ?? [];
  const ledgerSum = ledgerRows.reduce(
    (sum, row) => sum + Math.max(0, Number(row.amount ?? 0)),
    0
  );

  // 2) activity_logs 중 연결된 ledgers(source = 'activity_auto') 행이 없는 경우에만 detected_amount 합산
  //    (가계부 자동 기록을 끄고 입력했거나 연결 해제한 기록 보호)
  const autoLedgerPool = ledgerRows
    .filter((r) => r.source === "activity_auto")
    .map((r) => ({
      amount: Math.max(0, Number(r.amount ?? 0)),
      memo: (r.memo ?? "").trim(),
      used: false,
    }));

  const unlinkedActivitySum = activityLogs.reduce((sum, log) => {
    const amt = Math.max(0, Number(log.detected_amount ?? 0));
    if (amt <= 0) return sum;
    const logMemo = (log.note ?? "").trim();

    // 1차: 금액과 메모가 모두 일치하는 activity_auto 가계부 행과 1:1 매칭
    let match = autoLedgerPool.find(
      (p) => !p.used && p.amount === amt && p.memo === logMemo
    );
    // 2차: 가계부에서 금액만 수정된 경우 메모 일치로 매칭
    if (!match && logMemo) {
      match = autoLedgerPool.find((p) => !p.used && p.memo === logMemo);
    }

    if (match) {
      match.used = true;
      return sum;
    }
    return sum + amt;
  }, 0);

  return ledgerSum + unlinkedActivitySum;
}

export async function recalculateLifeGoal(
  supabase: SupabaseClient,
  userId: string,
  lifeGoalId: string
): Promise<void> {
  const { data: goal } = await supabase
    .from("life_goals")
    .select("id, status, target_hours, completed_at")
    .eq("id", lifeGoalId)
    .eq("user_id", userId)
    .maybeSingle();

  // 이미 아카이브된 노트는 건드리지 않음
  if (!goal || goal.status === "archived") return;

  const { data: subs } = await supabase
    .from("sub_goals")
    .select("logged_minutes, bonus_amount")
    .eq("user_id", userId)
    .eq("life_goal_id", lifeGoalId);

  const totalLogged = (subs ?? []).reduce(
    (sum, s) => sum + (s.logged_minutes ?? 0),
    0
  );
  const subBonusSum = (subs ?? []).reduce(
    (sum, s) => sum + (s.bonus_amount ?? 0),
    0
  );

  // linked_type = 'life_goal'로 직접 연결된 지출 합
  const directLedgerBonus = await sumTargetInvestmentAmount(
    supabase,
    userId,
    "life_goal",
    lifeGoalId,
    []
  );

  const totalBonus = subBonusSum + directLedgerBonus;
  const { totalProgress: progress } = computeProgressWithInvestment({
    loggedMinutes: totalLogged,
    bonusAmount: totalBonus,
    targetHours: goal.target_hours ?? 100,
    capPercent: TREE_INVESTMENT_CAP_PERCENT,
  });
  const growthStage = getTreeStageByProgress(progress);

  const nextCompletedAt =
    progress < 100
      ? null
      : goal.completed_at ?? new Date().toISOString();

  await supabase
    .from("life_goals")
    .update({
      logged_minutes: totalLogged,
      bonus_amount: totalBonus,
      progress,
      growth_stage: growthStage,
      completed_at: nextCompletedAt,
    })
    .eq("id", lifeGoalId)
    .eq("user_id", userId);
}

export async function recalculateSubGoalAndLifeGoal(
  supabase: SupabaseClient,
  userId: string,
  subGoalId: string
): Promise<void> {
  const { data: sub } = await supabase
    .from("sub_goals")
    .select("id, life_goal_id, target_hours")
    .eq("id", subGoalId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!sub) return;

  const { data: logs } = await supabase
    .from("activity_logs")
    .select("id, minutes, detected_amount, note")
    .eq("user_id", userId)
    .eq("target_type", "sub_goal")
    .eq("target_id", subGoalId);

  const totalLogged = (logs ?? []).reduce((sum, l) => sum + (l.minutes ?? 0), 0);
  const totalBonus = await sumTargetInvestmentAmount(
    supabase,
    userId,
    "sub_goal",
    subGoalId,
    (logs ?? []).map((l) => ({ id: l.id, detected_amount: l.detected_amount, note: l.note }))
  );

  const { totalProgress: progress } = computeProgressWithInvestment({
    loggedMinutes: totalLogged,
    bonusAmount: totalBonus,
    targetHours: sub.target_hours ?? 20,
    capPercent: TREE_INVESTMENT_CAP_PERCENT,
  });

  await supabase
    .from("sub_goals")
    .update({
      logged_minutes: totalLogged,
      bonus_amount: totalBonus,
      progress,
      is_completed: progress >= 100,
    })
    .eq("id", subGoalId)
    .eq("user_id", userId);

  if (sub.life_goal_id) {
    await recalculateLifeGoal(supabase, userId, sub.life_goal_id);
  }
}

export async function recalculateHobbyFlower(
  supabase: SupabaseClient,
  userId: string,
  flowerId: string
): Promise<void> {
  const { data: flower } = await supabase
    .from("hobby_flowers")
    .select("id, target_hours")
    .eq("id", flowerId)
    .eq("user_id", userId)
    .maybeSingle();

  if (!flower) return;

  const { data: logs } = await supabase
    .from("activity_logs")
    .select("id, minutes, detected_amount, note")
    .eq("user_id", userId)
    .eq("target_type", "hobby")
    .eq("target_id", flowerId);

  const totalLogged = (logs ?? []).reduce((sum, l) => sum + (l.minutes ?? 0), 0);
  const totalBonus = await sumTargetInvestmentAmount(
    supabase,
    userId,
    "hobby_flower",
    flowerId,
    (logs ?? []).map((l) => ({ id: l.id, detected_amount: l.detected_amount, note: l.note }))
  );

  const { totalProgress: progress } = computeProgressWithInvestment({
    loggedMinutes: totalLogged,
    bonusAmount: totalBonus,
    targetHours: flower.target_hours ?? 20,
    capPercent: FLOWER_INVESTMENT_CAP_PERCENT,
  });
  const growthStage = Math.min(3, Math.max(1, getTreeStageByProgress(progress)));

  await supabase
    .from("hobby_flowers")
    .update({
      logged_minutes: totalLogged,
      bonus_amount: totalBonus,
      progress,
      growth_stage: growthStage,
    })
    .eq("id", flowerId)
    .eq("user_id", userId);
}

export async function recalculateLinkedTarget(
  supabase: SupabaseClient,
  userId: string,
  linkedType: string | null | undefined,
  linkedId: string | null | undefined
): Promise<void> {
  if (!linkedType || !linkedId) return;
  if (linkedType === "sub_goal") {
    await recalculateSubGoalAndLifeGoal(supabase, userId, linkedId);
  } else if (linkedType === "life_goal") {
    await recalculateLifeGoal(supabase, userId, linkedId);
  } else if (linkedType === "hobby_flower") {
    await recalculateHobbyFlower(supabase, userId, linkedId);
  }
}
