import type { SupabaseClient } from "@supabase/supabase-js";
import { getTreeStageByProgress } from "@/lib/garden/assets";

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
  const totalBonus = (subs ?? []).reduce(
    (sum, s) => sum + (s.bonus_amount ?? 0),
    0
  );
  const targetMinutes = Math.max(1, (goal.target_hours ?? 100) * 60);
  const progress = Math.min(100, Math.round((totalLogged / targetMinutes) * 100));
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
    .select("minutes, detected_amount")
    .eq("user_id", userId)
    .eq("target_type", "sub_goal")
    .eq("target_id", subGoalId);

  const totalLogged = (logs ?? []).reduce((sum, l) => sum + (l.minutes ?? 0), 0);
  const totalBonus = (logs ?? []).reduce(
    (sum, l) => sum + (l.detected_amount ?? 0),
    0
  );
  const targetMinutes = Math.max(1, (sub.target_hours ?? 20) * 60);
  const progress = Math.min(100, Math.round((totalLogged / targetMinutes) * 100));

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
    .select("minutes, detected_amount")
    .eq("user_id", userId)
    .eq("target_type", "hobby")
    .eq("target_id", flowerId);

  const totalLogged = (logs ?? []).reduce((sum, l) => sum + (l.minutes ?? 0), 0);
  const totalBonus = (logs ?? []).reduce(
    (sum, l) => sum + (l.detected_amount ?? 0),
    0
  );
  const targetMinutes = Math.max(1, (flower.target_hours ?? 20) * 60);
  const progress = Math.min(100, Math.round((totalLogged / targetMinutes) * 100));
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
