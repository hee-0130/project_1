import fs from "fs";
import path from "path";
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

const REQUIRED_TABLES = [
  "future_letters",
  "admin_messages",
  "garden_layout_presets",
  "user_animal_layouts",
  "daily_quizzes",
  "user_wallets",
  "shop_animals",
  "user_animals",
  "currency_transactions",
  "hobby_flowers",
] as const;

const REQUIRED_PUBLIC_PATHS = [
  "animals/ant hill.png",
  "sign.png",
  "writing pad.png",
  "mailbox.png",
  "cost/leaf.png",
  "cost/tree branch.png",
  "cost_animals/cat.png",
  "cost_animals/dog.png",
  "cost_animals/nine-tailed fox.png",
  "cost_animals/unicorn.png",
] as const;

export async function GET() {
  const ok = await verifyAdmin();
  if (!ok) {
    return NextResponse.json({ error: "관리자 권한이 필요합니다." }, { status: 403 });
  }

  const admin = createAdminClient();
  const tables = await Promise.all(
    REQUIRED_TABLES.map(async (table) => {
      const { error } = await admin.from(table).select("*", { count: "exact", head: true });
      return {
        name: table,
        status: error ? ("ERROR" as const) : ("OK" as const),
        detail: error?.message ?? "조회 가능",
      };
    })
  );

  const publicDir = path.join(process.cwd(), "public");
  const assets = REQUIRED_PUBLIC_PATHS.map((relPath) => {
    const exists = fs.existsSync(path.join(publicDir, relPath));
    return {
      path: `/${relPath}`,
      status: exists ? ("OK" as const) : ("ERROR" as const),
    };
  });

  const hasSupabaseUrl = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const hasSupabaseAnon = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
  const hasServiceRole = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const hasAiKey = Boolean(
    process.env.OPENAI_API_KEY ||
      process.env.GEMINI_API_KEY ||
      process.env.GOOGLE_GENERATIVE_AI_API_KEY
  );

  const env = [
    {
      name: "NEXT_PUBLIC_SUPABASE_URL",
      configured: hasSupabaseUrl,
      status: hasSupabaseUrl ? ("OK" as const) : ("ERROR" as const),
      label: hasSupabaseUrl ? "설정됨" : "미설정",
    },
    {
      name: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      configured: hasSupabaseAnon,
      status: hasSupabaseAnon ? ("OK" as const) : ("ERROR" as const),
      label: hasSupabaseAnon ? "설정됨" : "미설정",
    },
    {
      name: "SUPABASE_SERVICE_ROLE_KEY",
      configured: hasServiceRole,
      status: hasServiceRole ? ("OK" as const) : ("ERROR" as const),
      label: hasServiceRole ? "설정됨" : "미설정",
    },
    {
      name: "AI_API_KEY (일일 퀴즈/목표 분석)",
      configured: hasAiKey,
      status: hasAiKey ? ("OK" as const) : ("WARN" as const),
      label: hasAiKey ? "설정됨" : "미설정 - 폴백 모드 동작 중",
    },
  ];

  return NextResponse.json({
    checkedAt: new Date().toISOString(),
    tables,
    assets,
    env,
  });
}
