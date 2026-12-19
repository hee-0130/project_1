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

export async function GET(req: Request) {
  const ok = await verifyAdmin();
  if (!ok) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }

  const url = new URL(req.url);
  const actionFilter = url.searchParams.get("action") ?? "all";
  const limit = Math.min(100, Math.max(10, Number(url.searchParams.get("limit") ?? 30)));

  const admin = createAdminClient();
  let query = admin
    .from("admin_audit_logs")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);

  if (actionFilter !== "all") {
    query = query.eq("action", actionFilter);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ logs: data ?? [] });
}
