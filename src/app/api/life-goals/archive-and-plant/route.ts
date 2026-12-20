import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const subGoalInputSchema = z.object({
  title: z.string().trim().min(1, "세부 목표 이름을 입력해 주세요.").max(120),
  target_hours: z.number().int().min(1).max(10000).default(20),
  branch_slot: z.number().int().min(1).max(8),
});

const archiveAndPlantSchema = z.object({
  archive_note_title: z.string().trim().max(120).optional(),
  title: z.string().trim().min(1, "새 인생 목표를 입력해 주세요.").max(120),
  description: z.string().trim().max(500).optional().default(""),
  tree_species: z.string().trim().min(1).max(40).default("oak"),
  target_hours: z.number().int().min(1).max(100000).default(100),
  sub_goals: z.array(subGoalInputSchema).max(8).optional().default([]),
});

function fallbackSummarizeGoal(title: string): string {
  const cleaned = title
    .replace(/(하기|되기|만들기|완성하기|성공하기|달성하기|배우기|읽기|쓰기)$/g, "")
    .replace(/[은는이가을를에의로와과도만]+$/g, "")
    .replace(/\s+/g, "")
    .trim();
  const base = cleaned || title.replace(/\s+/g, "").trim() || "목표설정";
  return Array.from(base).slice(0, 6).join("");
}

async function summarizeGoalKeyword(title: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return fallbackSummarizeGoal(title);

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        temperature: 0.2,
        max_tokens: 20,
        messages: [
          {
            role: "system",
            content:
              "사용자의 인생 목표를 나무 팻말에 들어갈 1~6글자 한국어 핵심 명사/키워드로만 요약하세요. 공백, 문장부호, 말줄임표(...) 없이 1~6글자 단어만 출력하세요.",
          },
          { role: "user", content: title },
        ],
      }),
    });
    if (!res.ok) return fallbackSummarizeGoal(title);
    const data = await res.json();
    const raw = String(data?.choices?.[0]?.message?.content ?? "")
      .replace(/[^\p{L}\p{N}]/gu, "")
      .trim();
    return Array.from(raw).slice(0, 6).join("") || fallbackSummarizeGoal(title);
  } catch {
    return fallbackSummarizeGoal(title);
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = archiveAndPlantSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const {
      archive_note_title,
      title,
      description,
      tree_species,
      target_hours,
      sub_goals,
    } = parsed.data;

    // 1. 현재 활성 인생 목표 조회 및 만개(100%) 검증
    const { data: currentGoal, error: fetchErr } = await supabase
      .from("life_goals")
      .select("*")
      .eq("user_id", user.id)
      .eq("status", "active")
      .maybeSingle();

    if (fetchErr || !currentGoal) {
      return NextResponse.json(
        { error: "현재 진행 중인 인생 목표 나무를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    const isFullBloom =
      currentGoal.progress >= 100 || currentGoal.growth_stage === 5;
    if (!isFullBloom) {
      return NextResponse.json(
        { error: "인생 목표 나무가 100% 만개한 뒤에만 보관할 수 있습니다." },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const resolvedCompletedAt = currentGoal.completed_at ?? now;
    const resolvedNoteTitle =
      archive_note_title && archive_note_title.length > 0
        ? archive_note_title
        : currentGoal.title;

    // 2. 기존 나무 아카이브 처리
    const { data: archivedGoal, error: archiveErr } = await supabase
      .from("life_goals")
      .update({
        status: "archived",
        completed_at: resolvedCompletedAt,
        archived_at: now,
        archive_note_title: resolvedNoteTitle,
      })
      .eq("id", currentGoal.id)
      .eq("user_id", user.id)
      .eq("status", "active")
      .select("*")
      .single();

    if (archiveErr || !archivedGoal) {
      return NextResponse.json(
        { error: "기존 나무 아카이브 처리에 실패했습니다." },
        { status: 500 }
      );
    }

    // 3. 새 인생 목표 나무 생성 (실패 시 기존 나무 active 복구)
    const { data: newGoal, error: createErr } = await supabase
      .from("life_goals")
      .insert({
        user_id: user.id,
        title,
        description,
        tree_species,
        target_hours,
        logged_minutes: 0,
        bonus_amount: 0,
        progress: 0,
        growth_stage: 1,
        status: "active",
      })
      .select("*")
      .single();

    if (createErr || !newGoal) {
      await supabase
        .from("life_goals")
        .update({
          status: "active",
          completed_at: currentGoal.completed_at,
          archived_at: currentGoal.archived_at,
          archive_note_title: currentGoal.archive_note_title,
        })
        .eq("id", currentGoal.id)
        .eq("user_id", user.id);

      return NextResponse.json(
        { error: "새 인생 목표 나무를 심는 데 실패했습니다." },
        { status: 500 }
      );
    }

    // 4. 새 세부 목표 생성 (실패 시 롤백)
    let createdSubGoals: Record<string, unknown>[] = [];
    if (sub_goals.length > 0) {
      const { data: insertedSubs, error: subErr } = await supabase
        .from("sub_goals")
        .insert(
          sub_goals.slice(0, 8).map((sg) => ({
            user_id: user.id,
            life_goal_id: newGoal.id,
            title: sg.title,
            target_hours: sg.target_hours,
            logged_minutes: 0,
            bonus_amount: 0,
            progress: 0,
            branch_slot: sg.branch_slot,
            is_completed: false,
          }))
        )
        .select("*");

      if (subErr) {
        await supabase
          .from("life_goals")
          .delete()
          .eq("id", newGoal.id)
          .eq("user_id", user.id);
        await supabase
          .from("life_goals")
          .update({
            status: "active",
            completed_at: currentGoal.completed_at,
            archived_at: currentGoal.archived_at,
            archive_note_title: currentGoal.archive_note_title,
          })
          .eq("id", currentGoal.id)
          .eq("user_id", user.id);

        return NextResponse.json(
          { error: "새 세부 목표를 저장하는 데 실패했습니다." },
          { status: 500 }
        );
      }

      createdSubGoals = insertedSubs ?? [];
    }

    const signKeyword = await summarizeGoalKeyword(title);

    return NextResponse.json({
      ok: true,
      archived_goal: archivedGoal,
      new_goal: newGoal,
      new_sub_goals: createdSubGoals,
      sign_keyword: signKeyword,
    });
  } catch (err) {
    console.error("[life-goals/archive-and-plant] 오류:", err);
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
