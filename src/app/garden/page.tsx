import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type {
  ActivityLog,
  Diary,
  GardenVisitor,
  HobbyFlower,
  Ledger,
  LifeGoal,
  SubGoal,
} from "@/lib/types/garden";
import { SketchbookGarden } from "@/components/garden/sketchbook-garden";

export const instant = false;

export default async function GardenPage() {
  await connection();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [
    { data: activeLifeGoals },
    { data: archivedLifeGoals },
    { data: allSubGoals },
    { data: hobbyFlowers },
    { data: diaries },
    { data: visitors },
    { data: activityLogs },
    { data: ledgers },
    { data: userLayouts },
    { data: pigAnimalRow },
    { data: savingsGoalRow },
  ] = await Promise.all([
    supabase
      .from("life_goals")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("created_at", { ascending: false })
      .limit(1)
      .returns<LifeGoal[]>(),
    supabase
      .from("life_goals")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "archived")
      .order("archived_at", { ascending: false })
      .returns<LifeGoal[]>(),
    supabase
      .from("sub_goals")
      .select("*")
      .eq("user_id", user.id)
      .order("branch_slot", { ascending: true })
      .returns<SubGoal[]>(),
    supabase
      .from("hobby_flowers")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true })
      .returns<HobbyFlower[]>(),
    supabase
      .from("diaries")
      .select("*")
      .eq("user_id", user.id)
      .order("diary_date", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<Diary[]>(),
    supabase
      .from("garden_visitors")
      .select("*")
      .eq("user_id", user.id)
      .returns<GardenVisitor[]>(),
    supabase
      .from("activity_logs")
      .select("*")
      .eq("user_id", user.id)
      .order("logged_at", { ascending: false })
      .limit(100)
      .returns<ActivityLog[]>(),
    supabase
      .from("ledgers")
      .select("*")
      .eq("user_id", user.id)
      .order("spent_at", { ascending: false })
      .order("created_at", { ascending: false })
      .returns<Ledger[]>(),
    supabase
      .from("user_animal_layouts")
      .select("animal_key, offset_x, root_sink_px, scale, z_index")
      .eq("user_id", user.id),
    supabase
      .from("user_animals")
      .select("species_code")
      .eq("user_id", user.id)
      .eq("species_code", "pig")
      .maybeSingle(),
    supabase
      .from("savings_goals")
      .select("unlocked_at")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  const activeGoal = activeLifeGoals?.[0] ?? null;
  const activeSubGoals = activeGoal
    ? (allSubGoals ?? []).filter((sg) => sg.life_goal_id === activeGoal.id)
    : [];

  return (
    <SketchbookGarden
      userId={user.id}
      lifeGoal={activeGoal}
      archivedGoals={archivedLifeGoals ?? []}
      subGoals={activeSubGoals}
      allSubGoals={allSubGoals ?? []}
      hobbyFlowers={hobbyFlowers ?? []}
      diaries={diaries ?? []}
      unlockedVisitors={visitors ?? []}
      activityLogs={activityLogs ?? []}
      ledgers={ledgers ?? []}
      userLayouts={userLayouts ?? []}
      pigUnlocked={Boolean(pigAnimalRow || savingsGoalRow?.unlocked_at)}
    />
  );
}
