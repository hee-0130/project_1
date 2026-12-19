import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) >>> 0;
  }
  return h;
}

function buildFallbackQuiz(goalTitle: string, localToday: string) {
  const label = goalTitle || "나의 목표";
  const pool = [
    {
      question: `'${label}' 목표를 꾸준히 성장시키기 위해 가장 효과적인 방법은 무엇일까요?`,
      options: [
        "작은 실천이라도 매일 기록하고 꾸준히 물주기",
        "한 번에 몰아서 하고 오래 쉬기",
        "목표만 세우고 기록하지 않기",
        "결과만 기다리며 아무것도 하지 않기",
      ],
      correct_index: 0,
    },
    {
      question: `'${label}' 달성을 위해 오늘 하루 15분만 투자한다면 어떤 태도가 좋을까요?`,
      options: [
        "완벽하지 않아도 오늘 할 수 있는 한 걸음을 바로 시작하기",
        "내일로 미루고 계획만 계속 고치기",
        "남들과 비교하며 조급해하기",
        "어려운 부분만 피해서 시간 보내기",
      ],
      correct_index: 0,
    },
    {
      question: `'${label}' 과정에서 슬럼프가 찾아왔을 때 가장 도움이 되는 행동은?`,
      options: [
        "목표를 아주 작은 단위로 쪼개어 성취감 다시 쌓기",
        "목표 자체를 포기하고 아예 잊어버리기",
        "원인을 돌아보지 않고 무작정 더 오래 버티기",
        "기록을 모두 지우고 처음부터 다시 시작하기",
      ],
      correct_index: 0,
    },
    {
      question: `'${label}' 성장을 위해 감정 일기와 성장 기록을 함께 남기면 좋은 이유는?`,
      options: [
        "나의 컨디션과 집중 패턴을 파악해 지속 가능성을 높여주기 때문",
        "남에게 보여주기 위한 숫자를 채우기 위해서",
        "실패한 날을 숨기기 위해서",
        "기록만 하면 노력 없이 목표가 이루어지기 때문",
      ],
      correct_index: 0,
    },
  ];
  const idx = hashString(`${label}:${localToday}`) % pool.length;
  return pool[idx];
}

async function generateAiQuiz(goalTitle: string, localToday: string) {
  const openAiKey = process.env.OPENAI_API_KEY;
  if (!openAiKey) {
    return buildFallbackQuiz(goalTitle, localToday);
  }

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.7,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "당신은 사용자의 목표 성장을 돕는 퀴즈 출제자입니다. 반드시 JSON으로만 응답하세요: {\"question\": string, \"options\": [string, string, string, string], \"correct_index\": 0|1|2|3}",
          },
          {
            role: "user",
            content: `오늘 날짜(${localToday})의 퀴즈입니다. 사용자의 현재 인생 목표: "${goalTitle}". 이 목표와 직접 관련된 새로운 4지선다 퀴즈 1문제를 한국어로 만들어 주세요.`,
          },
        ],
      }),
    });

    if (!res.ok) return buildFallbackQuiz(goalTitle, localToday);
    const data = await res.json();
    const parsed = JSON.parse(data?.choices?.[0]?.message?.content ?? "{}");
    if (
      typeof parsed.question === "string" &&
      Array.isArray(parsed.options) &&
      parsed.options.length === 4 &&
      Number.isInteger(parsed.correct_index) &&
      parsed.correct_index >= 0 &&
      parsed.correct_index <= 3
    ) {
      return {
        question: parsed.question,
        options: parsed.options.map(String),
        correct_index: parsed.correct_index,
      };
    }
  } catch {
    // 폴백 사용
  }

  return buildFallbackQuiz(goalTitle, localToday);
}

export async function GET(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const url = new URL(req.url);
  const localToday =
    url.searchParams.get("date") || new Date().toLocaleDateString("en-CA");

  if (!user || user.is_anonymous) {
    return NextResponse.json({ isGuest: true, quiz: null });
  }

  const admin = createAdminClient();
  const { data: existing } = await admin
    .from("daily_quizzes")
    .select(
      "id, quiz_date, goal_snapshot, question, options, selected_index, is_correct, reward_granted, created_at, answered_at"
    )
    .eq("user_id", user.id)
    .eq("quiz_date", localToday)
    .maybeSingle();

  const { data: lifeGoal } = await supabase
    .from("life_goals")
    .select("title")
    .eq("user_id", user.id)
    .maybeSingle();

  const goalTitle = lifeGoal?.title ?? "나의 성장";

  if (existing && (existing.selected_index !== null || existing.goal_snapshot === goalTitle)) {
    return NextResponse.json({ isGuest: false, quiz: existing });
  }

  const generated = await generateAiQuiz(goalTitle, localToday);

  if (existing && existing.selected_index === null) {
    const { data: updated, error: updateErr } = await admin
      .from("daily_quizzes")
      .update({
        goal_snapshot: goalTitle,
        question: generated.question,
        options: generated.options,
        correct_index: generated.correct_index,
      })
      .eq("id", existing.id)
      .select(
        "id, quiz_date, goal_snapshot, question, options, selected_index, is_correct, reward_granted, created_at, answered_at"
      )
      .single();

    if (!updateErr && updated) {
      return NextResponse.json({ isGuest: false, quiz: updated });
    }
  }

  const { data: created, error } = await admin
    .from("daily_quizzes")
    .insert({
      user_id: user.id,
      quiz_date: localToday,
      goal_snapshot: goalTitle,
      question: generated.question,
      options: generated.options,
      correct_index: generated.correct_index,
      reward_granted: false,
    })
    .select(
      "id, quiz_date, goal_snapshot, question, options, selected_index, is_correct, reward_granted, created_at, answered_at"
    )
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ isGuest: false, quiz: created });
}
