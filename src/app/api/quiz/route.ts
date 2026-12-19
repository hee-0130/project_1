import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

const FALLBACK_QUIZZES = [
  {
    question: "작은 습관이 모여 큰 목표를 이루는 과정을 가장 잘 설명하는 것은?",
    options: [
      "매일 조금씩 꾸준히 기록하고 물주기",
      "한 번에 몰아서 하고 쉬기",
      "목표를 세우고 기록하지 않기",
      "결과만 기다리며 아무것도 안 하기",
    ],
    correct_index: 0,
  },
  {
    question: "나의 비밀 화원에서 취미 꽃이 만개(Full bloom)하려면 무엇이 필요할까요?",
    options: [
      "시간과 노력을 꾸준히 기록하기",
      "아무 활동도 하지 않고 기다리기",
      "목표를 삭제하기",
      "화원을 닫아두기",
    ],
    correct_index: 0,
  },
  {
    question: "성장을 오래 유지하기 위해 가장 좋은 태도는 무엇일까요?",
    options: [
      "무리하지 않고 내 속도에 맞춰 기록하기",
      "남과 비교하며 포기하기",
      "첫날에만 열심히 하기",
      "계획 없이 하루를 보내기",
    ],
    correct_index: 0,
  },
];

export async function GET(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const url = new URL(req.url);
  const localToday =
    url.searchParams.get("date") || new Date().toLocaleDateString("en-CA");

  if (!user || user.is_anonymous) {
    return NextResponse.json({ isGuest: true, attempt: null });
  }

  const { data: existing } = await supabase
    .from("daily_quiz_attempts")
    .select("*")
    .eq("user_id", user.id)
    .eq("quiz_date", localToday)
    .maybeSingle();

  if (existing) {
    return NextResponse.json({ isGuest: false, attempt: existing });
  }

  const idx =
    Math.abs(
      localToday.split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
    ) % FALLBACK_QUIZZES.length;
  const picked = FALLBACK_QUIZZES[idx];

  const { data: created, error } = await supabase
    .from("daily_quiz_attempts")
    .insert({
      user_id: user.id,
      quiz_date: localToday,
      question: picked.question,
      options: picked.options,
      correct_index: picked.correct_index,
      reward_leaves: 0,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ isGuest: false, attempt: created });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return NextResponse.json(
      { error: "게스트 모드에서는 퀴즈 보상을 저장할 수 없습니다." },
      { status: 403 }
    );
  }

  const bodyJson = await req.json().catch(() => null);
  const attemptId = String(bodyJson?.attempt_id ?? "").trim();
  const selectedIndex = Number(bodyJson?.selected_index);

  if (!attemptId || !Number.isInteger(selectedIndex)) {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const { data: attempt, error: fetchErr } = await supabase
    .from("daily_quiz_attempts")
    .select("*")
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .single();

  if (fetchErr || !attempt) {
    return NextResponse.json(
      { error: "퀴즈 정보를 찾을 수 없습니다." },
      { status: 404 }
    );
  }

  if (attempt.selected_index !== null) {
    return NextResponse.json({ attempt, alreadyAnswered: true });
  }

  const isCorrect = selectedIndex === attempt.correct_index;
  const rewardLeaves = isCorrect ? 15 : 5;

  const { data: updatedAttempt, error: updateErr } = await supabase
    .from("daily_quiz_attempts")
    .update({
      selected_index: selectedIndex,
      is_correct: isCorrect,
      reward_leaves: rewardLeaves,
    })
    .eq("id", attemptId)
    .eq("user_id", user.id)
    .select()
    .single();

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 });
  }

  // 지갑에 나뭇잎 적립
  const { data: wallet } = await supabase
    .from("user_wallets")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  const nextLeaves = (wallet?.leaves ?? 0) + rewardLeaves;
  await supabase.from("user_wallets").upsert({
    user_id: user.id,
    leaves: nextLeaves,
    branches: wallet?.branches ?? 0,
    updated_at: new Date().toISOString(),
  });

  return NextResponse.json({
    attempt: updatedAttempt,
    rewardLeaves,
    leaves: nextLeaves,
  });
}
