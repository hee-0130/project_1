import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const diaryAnalysisSchema = z.object({
  weather: z.enum(["sunny", "cloudy", "rainy", "snowy", "foggy"]),
  ai_comment: z.string(),
});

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
    const content = typeof body?.content === "string" ? body.content.trim() : "";

    if (!content) {
      return NextResponse.json(
        { error: "일기 내용을 입력해 주세요." },
        { status: 400 }
      );
    }

    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      console.error("[diary/analyze] GOOGLE_GENERATIVE_AI_API_KEY 누락");
      return NextResponse.json({
        weather: "cloudy",
        ai_comment: "오늘의 마음을 조용히 기록해 주셨네요. 잠시 쉬어가도 좋아요.",
        is_fallback: true,
      });
    }

    const { object } = await generateObject({
      model: google("gemini-3.5-flash-lite"),
      schema: diaryAnalysisSchema,
      system: `당신은 '나의 비밀 화원'의 따뜻한 정원지기입니다.
사용자가 작성한 감정 일기를 읽고 아래 기준에 따라 마음의 날씨(weather)를 정확히 1가지로 판독하고, 일기 속 구체적인 감정과 상황에 공감하는 짧은 한국어 한 줄 코멘트(ai_comment, 35~50자 내외)를 작성하세요.

[날씨 판독 기준]
- rainy (비): 슬픔, 우울, 눈물, 상처, 좌절, 크게 속상함, 지치고 힘든 마음
- cloudy (흐림): 약간 울적함, 답답함, 무기력, 심란함, 그저 그런 기분
- foggy (안개): 혼란스러움, 불안, 막막함, 고민, 갈피를 못 잡겠음
- snowy (눈): 쓸쓸함, 공허함, 차분한 고독, 그리움, 조용히 가라앉은 기분
- sunny (맑음): 기쁨, 설렘, 뿌듯함, 감사, 행복, 가벼운 기대감

[코멘트 작성 규칙]
- 뻔한 고정 멘트는 피하고, 일기 속 구체적 상황과 감정에 직접 공감하는 다정한 한 문장을 작성하세요.`,
      prompt: `일기 내용:\n"""\n${content}\n"""`,
    });

    return NextResponse.json({ ...object, is_fallback: false });
  } catch (err) {
    console.error("[diary/analyze] Gemini API 호출 실패:", err);
    return NextResponse.json({
      weather: "cloudy",
      ai_comment: "오늘 하루도 수고했어요. 잠시 숨을 고르며 마음을 쉬어가요.",
      is_fallback: true,
    });
  }
}
