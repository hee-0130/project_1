import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminSessionValid } from "@/lib/auth/admin-session";

const ALLOWED_MIME = new Set(["image/png", "image/webp", "image/jpeg"]);
const MAX_BYTES = 5 * 1024 * 1024;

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

export async function POST(req: Request) {
  const ok = await verifyAdmin();
  if (!ok) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 401 });
  }

  const formData = await req.formData().catch(() => null);
  const file = formData?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "이미지 파일을 선택해 주세요." }, { status: 400 });
  }

  if (!ALLOWED_MIME.has(file.type)) {
    return NextResponse.json(
      { error: "PNG, WebP, JPG 이미지만 업로드할 수 있습니다." },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "이미지 크기는 5MB 이하여야 합니다." },
      { status: 400 }
    );
  }

  const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const admin = createAdminClient();
  const { error: uploadErr } = await admin.storage
    .from("shop-animals")
    .upload(fileName, buffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadErr) {
    return NextResponse.json(
      { error: `이미지 업로드 실패: ${uploadErr.message}` },
      { status: 500 }
    );
  }

  const { data: publicData } = admin.storage
    .from("shop-animals")
    .getPublicUrl(fileName);

  return NextResponse.json({ ok: true, image_path: publicData.publicUrl });
}
