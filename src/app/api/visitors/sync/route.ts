import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ANIMAL_CATALOG } from "@/lib/garden/assets";
import type { DiaryWeather } from "@/lib/types/garden";

export async function POST() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const [
      { data: lifeGoals },
      { data: grownFlowers },
      { data: diaries },
      { data: existingVisitors },
    ] = await Promise.all([
      supabase
        .from("life_goals")
        .select("growth_stage")
        .eq("user_id", user.id)
        .limit(1),
      supabase
        .from("hobby_flowers")
        .select("id")
        .eq("user_id", user.id)
        .gt("logged_minutes", 0),
      supabase
        .from("diaries")
        .select("weather")
        .eq("user_id", user.id)
        .order("diary_date", { ascending: false })
        .order("created_at", { ascending: false })
        .limit(1),
      supabase
        .from("garden_visitors")
        .select("species_code, is_unlocked")
        .eq("user_id", user.id),
    ]);

    const hasLifeGoal = (lifeGoals?.length ?? 0) > 0;
    const treeStage = lifeGoals?.[0]?.growth_stage ?? 1;
    const flowerCount = grownFlowers?.length ?? 0;
    const currentWeather: DiaryWeather = diaries?.[0]?.weather ?? "sunny";

    const eligible = ANIMAL_CATALOG.filter((a) => {
      if (a.visitor_group === "growth") {
        if (a.trigger_key === "flower_1") return flowerCount >= 1;
        if (a.trigger_key === "flower_3") return flowerCount >= 3;
        if (a.trigger_key === "flower_4") return flowerCount >= 4;
        if (a.trigger_key === "tree_2") return hasLifeGoal && treeStage >= 2;
        if (a.trigger_key === "tree_3") return hasLifeGoal && treeStage >= 3;
        if (a.trigger_key === "tree_5") return hasLifeGoal && treeStage >= 5;
        return false;
      }
      if (a.trigger_key === "cloudy_foggy") {
        return currentWeather === "cloudy" || currentWeather === "foggy";
      }
      return a.trigger_key === currentWeather;
    });

    const unlockedSet = new Set(
      (existingVisitors ?? [])
        .filter((v) => v.is_unlocked)
        .map((v) => v.species_code)
    );

    const newlyUnlocked = eligible.filter(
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
      newly_unlocked: newlyUnlocked.map((a) => a.species_name),
      total_unlocked: unlockedSet.size + newlyUnlocked.length,
    });
  } catch (err) {
    console.error("[visitors/sync] 오류:", err);
    return NextResponse.json({ error: "동기화 실패" }, { status: 500 });
  }
}
