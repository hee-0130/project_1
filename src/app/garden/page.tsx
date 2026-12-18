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
    { data: lifeGoals },
    { data: subGoals },
    { data: hobbyFlowers },
    { data: diaries },
    { data: visitors },
    { data: activityLogs },
    { data: ledgers },
  ] = await Promise.all([
    supabase
      .from("life_goals")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true })
      .limit(1)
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
  ]);

  return (
    <SketchbookGarden
      userId={user.id}
      lifeGoal={lifeGoals?.[0] ?? null}
      subGoals={subGoals ?? []}
      hobbyFlowers={hobbyFlowers ?? []}
      diaries={diaries ?? []}
      unlockedVisitors={visitors ?? []}
      activityLogs={activityLogs ?? []}
      ledgers={ledgers ?? []}
    />
  );
}
