import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE_NAME,
  ADMIN_IDLE_TIMEOUT_MS,
  createAdminSessionToken,
} from "@/lib/auth/admin-session";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const password = typeof body?.password === "string" ? body.password : "";
    const expected = process.env.ADMIN_LOGIN_PASSWORD ?? "";

    if (!expected) {
      return NextResponse.json(
        { error: "관리자 비밀번호가 서버에 설정되지 않았습니다." },
        { status: 500 }
      );
    }

    const inputBuf = Buffer.from(password, "utf8");
    const expectedBuf = Buffer.from(expected, "utf8");

    const isMatch =
      inputBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(inputBuf, expectedBuf);

    if (!isMatch) {
      return NextResponse.json(
        { error: "관리자 비밀번호가 일치하지 않습니다." },
        { status: 401 }
      );
    }

    const token = createAdminSessionToken();
    const response = NextResponse.json({ ok: true, redirectTo: "/admin" });

    response.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: Math.floor(ADMIN_IDLE_TIMEOUT_MS / 1000),
    });

    return response;
  } catch {
    return NextResponse.json(
      { error: "관리자 로그인 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
