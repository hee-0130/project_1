import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const DAILY_QUIZ_LEAF_REWARD = 1;

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return NextResponse.json(
      { error: "게스트 모드에서는 퀴즈 보상을 받을 수 없습니다." },
      { status: 403 }
    );
  }

  const bodyJson = await req.json().catch(() => null);
  const quizId = String(bodyJson?.quiz_id ?? "").trim();
  const selectedIndex = Number(bodyJson?.selected_index);

  if (!quizId || !Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex > 3) {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: quiz, error: fetchErr } = await admin
    .from("daily_quizzes")
    .select("*")
    .eq("id", quizId)
    .eq("user_id", user.id)
    .single();

  if (fetchErr || !quiz) {
    return NextResponse.json(
      { error: "퀴즈 정보를 찾을 수 없습니다." },
      { status: 404 }
    );
  }

  if (quiz.selected_index !== null) {
    return NextResponse.json({
      quiz: {
        id: quiz.id,
        quiz_date: quiz.quiz_date,
        goal_snapshot: quiz.goal_snapshot,
        question: quiz.question,
        options: quiz.options,
        selected_index: quiz.selected_index,
        is_correct: quiz.is_correct,
        reward_granted: quiz.reward_granted,
        answered_at: quiz.answered_at,
      },
      alreadyAnswered: true,
      rewardLeaves: 0,
    });
  }

  const isCorrect = selectedIndex === quiz.correct_index;
  const shouldGrantReward = isCorrect && !quiz.reward_granted;
  const rewardLeaves = shouldGrantReward ? DAILY_QUIZ_LEAF_REWARD : 0;

  const { data: updatedQuiz, error: updateErr } = await admin
    .from("daily_quizzes")
    .update({
      selected_index: selectedIndex,
      is_correct: isCorrect,
      reward_granted: shouldGrantReward ? true : quiz.reward_granted,
      answered_at: new Date().toISOString(),
    })
    .eq("id", quizId)
    .eq("user_id", user.id)
    .select(
      "id, quiz_date, goal_snapshot, question, options, selected_index, is_correct, reward_granted, created_at, answered_at"
    )
    .single();

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  let nextLeaves: number | undefined;
  if (shouldGrantReward) {
    const { data: wallet } = await admin
      .from("user_wallets")
      .select("leaves, branches")
      .eq("user_id", user.id)
      .maybeSingle();

    nextLeaves = (wallet?.leaves ?? 0) + rewardLeaves;
    await admin.from("user_wallets").upsert({
      user_id: user.id,
      leaves: nextLeaves,
      branches: wallet?.branches ?? 0,
      updated_at: new Date().toISOString(),
    });

    await admin.from("currency_transactions").insert({
      user_id: user.id,
      currency: "leaves",
      delta: rewardLeaves,
      reason: "daily_quiz_reward",
      ref_id: quizId,
    });
  }

  return NextResponse.json({
    quiz: updatedQuiz,
    isCorrect,
    rewardLeaves,
    leaves: nextLeaves,
  });
}
