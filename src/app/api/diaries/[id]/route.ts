import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const patchDiarySchema = z.object({
  content: z.string().trim().min(1, "일기 내용을 입력해 주세요.").max(4000),
  diary_date: z.string().optional(),
  weather: z.enum(["sunny", "cloudy", "rainy", "foggy"]).optional(),
  reanalyze_weather: z.boolean().optional().default(false),
});

async function analyzeDiaryWeather(
  content: string
): Promise<{ weather: "sunny" | "cloudy" | "rainy" | "foggy"; ai_comment: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `다음 일기의 감정을 분석해 JSON으로만 답하세요. weather는 반드시 "sunny", "cloudy", "rainy", "foggy" 중 하나이고, ai_comment는 1문장 따뜻한 위로/응원입니다.\n\n일기:\n${content}`,
                },
              ],
            },
          ],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const parsed = JSON.parse(text);
    const w = parsed?.weather;
    if (w === "sunny" || w === "cloudy" || w === "rainy" || w === "foggy") {
      return {
        weather: w,
        ai_comment: typeof parsed.ai_comment === "string" ? parsed.ai_comment : "",
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = patchDiarySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    let nextWeather = parsed.data.weather;
    let nextComment: string | undefined;
    let isFallback = false;

    if (parsed.data.reanalyze_weather) {
      const analyzed = await analyzeDiaryWeather(parsed.data.content);
      if (analyzed) {
        nextWeather = analyzed.weather;
        if (analyzed.ai_comment) nextComment = analyzed.ai_comment;
      } else {
        isFallback = true;
      }
    }

    const { data: updated, error: updateErr } = await supabase
      .from("diaries")
      .update({
        content: parsed.data.content,
        ...(parsed.data.diary_date ? { diary_date: parsed.data.diary_date } : {}),
        ...(nextWeather ? { weather: nextWeather } : {}),
        ...(nextComment !== undefined ? { ai_comment: nextComment } : {}),
      })
      .eq("id", id)
      .eq("user_id", user.id)
      .select("*")
      .single();

    if (updateErr || !updated) {
      return NextResponse.json(
        { error: "일기 수정에 실패했습니다." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, diary: updated, is_fallback: isFallback });
  } catch (err) {
    console.error("[diaries/PATCH] 오류:", err);
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const { error: delErr } = await supabase
      .from("diaries")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (delErr) {
      return NextResponse.json(
        { error: "일기 삭제에 실패했습니다." },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[diaries/DELETE] 오류:", err);
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
