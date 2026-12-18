import { NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME } from "@/lib/auth/admin-session";

export async function POST() {
  const response = NextResponse.json({ ok: true, redirectTo: "/login" });
  response.cookies.delete(ADMIN_COOKIE_NAME);
  return response;
}
