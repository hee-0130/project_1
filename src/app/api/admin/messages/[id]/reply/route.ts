import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminSessionValid } from "@/lib/auth/admin-session";

async function verifyAdmin() {
  const hasAdminCookie = await isAdminSessionValid();
  if (hasAdminCookie) return true;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  return profile?.role === "admin";
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const ok = await verifyAdmin();
  if (!ok) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }

  const { id } = await context.params;
  const body = (await req.json().catch(() => null)) as { reply?: string } | null;
  const replyText = body?.reply?.trim() ?? "";

  if (!replyText) {
    return NextResponse.json({ error: "답장 내용을 입력해 주세요." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("admin_messages")
    .update({
      admin_reply: replyText,
      replied_at: new Date().toISOString(),
      reply_read_by_user: false,
      status: "replied",
      is_read: true,
    })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ message: data });
}
