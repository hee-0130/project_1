import { NextResponse } from "next/server";

function fallbackSummarizeGoal(title: string): string {
  const cleaned = title
    .replace(/(하기|되기|만들기|완성하기|성공하기|달성하기|배우기|읽기|쓰기)$/g, "")
    .replace(/[은는이가을를에의로와과도만]+$/g, "")
    .replace(/\s+/g, "")
    .trim();
  const base = cleaned || title.replace(/\s+/g, "").trim() || "목표설정";
  return Array.from(base).slice(0, 6).join("");
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { title?: string } | null;
  const title = body?.title?.trim() ?? "";
  if (!title) {
    return NextResponse.json({ keyword: "목표설정" });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ keyword: fallbackSummarizeGoal(title) });
  }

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
    if (!res.ok) {
      return NextResponse.json({ keyword: fallbackSummarizeGoal(title) });
    }
    const data = await res.json();
    const raw = String(data?.choices?.[0]?.message?.content ?? "")
      .replace(/[^\p{L}\p{N}]/gu, "")
      .trim();
    const keyword = Array.from(raw).slice(0, 6).join("") || fallbackSummarizeGoal(title);
    return NextResponse.json({ keyword });
  } catch {
    return NextResponse.json({ keyword: fallbackSummarizeGoal(title) });
  }
}
