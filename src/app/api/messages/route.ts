import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const ALLOWED_CATEGORIES = ["문의", "건의", "버그 제보", "기타"] as const;

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return NextResponse.json({ messages: [], isGuest: true });
  }

  const { data, error } = await supabase
    .from("admin_messages")
    .select("id, user_id, sender_name, category, title, body, status, created_at, read_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ messages: data ?? [], isGuest: false });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const bodyJson = await req.json().catch(() => null);
  const category = String(bodyJson?.category ?? "").trim();
  const title = bodyJson?.title ? String(bodyJson.title).trim() : null;
  const body = String(bodyJson?.body ?? "").trim();

  if (!ALLOWED_CATEGORIES.includes(category as (typeof ALLOWED_CATEGORIES)[number])) {
    return NextResponse.json(
      { error: "올바른 분류를 선택해 주세요." },
      { status: 400 }
    );
  }

  if (!body) {
    return NextResponse.json(
      { error: "편지 내용을 입력해 주세요." },
      { status: 400 }
    );
  }

  // 게스트(익명) 또는 비로그인은 user_id null, sender_name '게스트'로 저장
  if (!user || user.is_anonymous) {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("admin_messages")
      .insert({
        user_id: null,
        sender_name: "게스트",
        category,
        title,
        body,
        status: "unread",
      })
      .select()
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ message: data }, { status: 201 });
  }

  // 로그인 이용자: profiles 테이블 또는 user_metadata에서 닉네임 자동 조회
  const { data: profile } = await supabase
    .from("profiles")
    .select("nickname")
    .eq("id", user.id)
    .maybeSingle();

  const resolvedSenderName =
    profile?.nickname?.trim() ||
    (typeof user.user_metadata?.nickname === "string" &&
      user.user_metadata.nickname.trim()) ||
    (typeof user.user_metadata?.name === "string" &&
      user.user_metadata.name.trim()) ||
    user.email?.split("@")[0] ||
    "이용자";

  const { data, error } = await supabase
    .from("admin_messages")
    .insert({
      user_id: user.id,
      sender_name: resolvedSenderName,
      category,
      title,
      body,
      status: "unread",
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ message: data }, { status: 201 });
}
