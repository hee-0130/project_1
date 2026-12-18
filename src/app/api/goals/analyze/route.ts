import { NextResponse } from "next/server";
import { generateObject } from "ai";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const goalAnalysisSchema = z.object({
  difficulty_level: z.enum(["light", "moderate", "challenging", "epic"]),
  recommended_total_hours: z.number().int().min(5).max(5000),
  recommended_tree_species: z.enum([
    "oak",
    "cherry",
    "pine",
    "apple",
    "zelkova",
  ]),
  recommended_sub_goals: z
    .array(
      z.object({
        title: z.string(),
        estimated_hours: z.number().int().min(1).max(1500),
        rationale: z.string(),
      })
    )
    .min(1)
    .max(8),
  analysis_summary: z.string(),
});

function buildRealisticFallback(title: string, treeSpecies: string) {
  const text = title.toLowerCase();
  const isEpic = /(집\s*짓기|건축|창업|사업|이민|박사|출간)/.test(text);
  const isChallenging = /(취업|이직|포트폴리오|자격증|영어|개발자|코딩|재테크)/.test(
    text
  );
  const isLight = /(물\s*마시기|스트레칭|명상|산책|정리|습관)/.test(text);

  const totalHours = isEpic ? 1000 : isChallenging ? 320 : isLight ? 20 : 80;
  const difficulty = isEpic
    ? ("epic" as const)
    : isChallenging
    ? ("challenging" as const)
    : isLight
    ? ("light" as const)
    : ("moderate" as const);

  const ratios = [0.15, 0.25, 0.25, 0.2, 0.15];
  const titles = [
    `${title} 조사 및 전체 계획`,
    "기초 역량 · 자원 준비",
    "핵심 실행 및 집중 구축",
    "중간 점검 및 보완",
    "최종 완성 및 마무리",
  ];

  return {
    fallback: true,
    difficulty_level: difficulty,
    recommended_total_hours: totalHours,
    recommended_tree_species: (
      ["oak", "cherry", "pine", "apple", "zelkova"].includes(treeSpecies)
        ? treeSpecies
        : "oak"
    ) as "oak" | "cherry" | "pine" | "apple" | "zelkova",
    recommended_sub_goals: titles.map((t, idx) => ({
      title: t,
      estimated_hours: Math.max(1, Math.round(totalHours * ratios[idx])),
      rationale: `${title} 달성을 위한 ${idx + 1}단계 핵심 과정입니다.`,
    })),
    analysis_summary: `목표 규모를 고려해 총 ${totalHours}시간 기준으로 참고용 초안을 구성했습니다.`,
  };
}

export async function POST(request: Request) {
  let title = "나의 목표";
  let treeSpecies = "oak";

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const body = await request.json();
    title = typeof body?.title === "string" ? body.title.trim() : "";
    treeSpecies =
      typeof body?.tree_species === "string" ? body.tree_species : "oak";

    if (!title) {
      return NextResponse.json(
        { error: "인생 목표 제목을 먼저 입력해 주세요." },
        { status: 400 }
      );
    }

    if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      return NextResponse.json(buildRealisticFallback(title, treeSpecies));
    }

    const { object } = await generateObject({
      model: google("gemini-3.5-flash-lite"),
      schema: goalAnalysisSchema,
      prompt: `당신은 '나의 비밀 화원'의 현실적인 목표 설계 코치입니다.
사용자의 인생 목표를 분석해 난이도, 현실적인 총 예상 소요 시간, 어울리는 나무 품종, 그리고 최대 8개 이하의 구체적인 세부 목표를 한국어로 제안해 주세요.
- 가벼운 습관: 10~40시간 (light)
- 중기 프로젝트: 50~150시간 (moderate)
- 취업·이직·자격증: 250~600시간 (challenging)
- 내 집 짓기·창업 등 대형 프로젝트: 800~2000시간 (epic)

목표 제목: ${title}
현재 선택 품종: ${treeSpecies}`,
    });

    return NextResponse.json({ ...object, fallback: false });
  } catch (err) {
    console.error("[goals/analyze] Gemini API 호출 실패:", err);
    return NextResponse.json(
      buildRealisticFallback(title || "나의 목표", treeSpecies)
    );
  }
}
