import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return NextResponse.json({ letters: [], isGuest: true });
  }

  const { data, error } = await supabase
    .from("future_letters")
    .select("id, user_id, deliver_on, title, body, created_at, opened_at, is_opened")
    .eq("user_id", user.id)
    .order("deliver_on", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ letters: data ?? [], isGuest: false });
}

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return NextResponse.json(
      {
        error:
          "게스트 모드에서는 편지를 서버에 영구 저장할 수 없습니다. Google 로그인 후 이용해 주세요.",
      },
      { status: 403 }
    );
  }

  const bodyJson = await req.json().catch(() => null);
  const deliverOn = String(bodyJson?.deliver_on ?? "").trim();
  const title = bodyJson?.title ? String(bodyJson.title).trim() : null;
  const body = String(bodyJson?.body ?? "").trim();
  const localToday = String(bodyJson?.local_today ?? "").trim();

  if (!/^\d{4}-\d{2}-\d{2}$/.test(deliverOn)) {
    return NextResponse.json(
      { error: "올바른 도착 날짜(YYYY-MM-DD)를 선택해 주세요." },
      { status: 400 }
    );
  }

  if (localToday && /^\d{4}-\d{2}-\d{2}$/.test(localToday) && deliverOn < localToday) {
    return NextResponse.json(
      { error: "도착 날짜는 오늘 이후로만 선택할 수 있습니다." },
      { status: 400 }
    );
  }

  if (!body) {
    return NextResponse.json(
      { error: "편지 내용을 입력해 주세요." },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("future_letters")
    .insert({
      user_id: user.id,
      deliver_on: deliverOn,
      title,
      body,
      is_opened: false,
    })
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ letter: data }, { status: 201 });
}

export async function PATCH(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || user.is_anonymous) {
    return NextResponse.json({ ok: true, isGuest: true });
  }

  const bodyJson = await req.json().catch(() => null);
  const id = String(bodyJson?.id ?? "").trim();
  if (!id) {
    return NextResponse.json({ error: "편지 ID가 필요합니다." }, { status: 400 });
  }

  const { data, error } = await supabase
    .from("future_letters")
    .update({
      is_opened: true,
      opened_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("user_id", user.id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ letter: data });
}
