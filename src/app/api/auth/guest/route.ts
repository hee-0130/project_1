import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const guestAuthSchema = z.object({
  nickname: z
    .string()
    .trim()
    .min(2, "닉네임은 2글자 이상이어야 합니다.")
    .max(20, "닉네임은 20글자 이하로 입력해 주세요."),
  pin: z.string().regex(/^\d{6}$/, "PIN은 숫자 6자리여야 합니다."),
});

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(pin, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

function verifyPin(pin: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(":");
  if (!salt || !keyHex) return false;
  const keyBuffer = Buffer.from(keyHex, "hex");
  const derivedBuffer = crypto.scryptSync(pin, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

function deriveGuestPassword(email: string): string {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return crypto.createHmac("sha256", secret).update(email).digest("hex");
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = guestAuthSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const { nickname, pin } = parsed.data;
    const admin = createAdminClient();
    const supabase = await createClient();

    const { data: existingProfile, error: lookupError } = await admin
      .from("profiles")
      .select("id, auth_type, role, guest_pin_hash")
      .eq("nickname", nickname)
      .maybeSingle();

    if (lookupError) {
      return NextResponse.json(
        { error: `프로필 조회 중 오류가 발생했습니다: ${lookupError.message}` },
        { status: 500 }
      );
    }

    if (existingProfile) {
      if (existingProfile.auth_type !== "guest" || !existingProfile.guest_pin_hash) {
        return NextResponse.json(
          { error: "이미 사용 중인 닉네임입니다." },
          { status: 409 }
        );
      }

      const isValid = verifyPin(pin, existingProfile.guest_pin_hash);
      if (!isValid) {
        return NextResponse.json(
          { error: "닉네임 또는 숫자 6자리 PIN이 일치하지 않습니다." },
          { status: 401 }
        );
      }

      const { data: userData, error: userErr } = await admin.auth.admin.getUserById(
        existingProfile.id
      );
      if (userErr || !userData.user?.email) {
        return NextResponse.json(
          { error: "게스트 계정 정보를 불러올 수 없습니다." },
          { status: 500 }
        );
      }

      const password = deriveGuestPassword(userData.user.email);
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: userData.user.email,
        password,
      });

      if (signInErr) {
        return NextResponse.json(
          { error: "게스트 로그인에 실패했습니다." },
          { status: 401 }
        );
      }

      return NextResponse.json({
        ok: true,
        isNew: false,
        redirectTo: existingProfile.role === "admin" ? "/admin" : "/garden",
      });
    }

    // 신규 게스트 계정 생성
    const guestEmail = `guest_${crypto.randomUUID()}@secret-garden.local`;
    const guestPassword = deriveGuestPassword(guestEmail);
    const pinHash = hashPin(pin);

    const { data: createdUser, error: createErr } = await admin.auth.admin.createUser({
      email: guestEmail,
      password: guestPassword,
      email_confirm: true,
      user_metadata: { nickname, auth_type: "guest" },
    });

    if (createErr || !createdUser.user) {
      return NextResponse.json(
        { error: "게스트 계정 생성에 실패했습니다." },
        { status: 500 }
      );
    }

    const { error: insertProfileErr } = await admin.from("profiles").insert({
      id: createdUser.user.id,
      nickname,
      auth_type: "guest",
      role: "user",
      guest_pin_hash: pinHash,
    });

    if (insertProfileErr) {
      await admin.auth.admin.deleteUser(createdUser.user.id);
      return NextResponse.json(
        { error: "닉네임이 이미 존재하거나 프로필 저장에 실패했습니다." },
        { status: 409 }
      );
    }

    const { error: signInNewErr } = await supabase.auth.signInWithPassword({
      email: guestEmail,
      password: guestPassword,
    });

    if (signInNewErr) {
      return NextResponse.json(
        { error: "계정은 생성되었으나 로그인 세션 연결에 실패했습니다." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      ok: true,
      isNew: true,
      redirectTo: "/garden",
    });
  } catch {
    return NextResponse.json(
      { error: "요청 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
