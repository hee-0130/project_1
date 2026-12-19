import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { LoginForm } from "@/components/auth/login-form";
import { DoodleCrewFooter } from "@/components/ui/doodle-crew-footer";

export const instant = false;

export default async function LoginPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profile?.role === "admin") {
      redirect("/admin");
    }
    redirect("/garden");
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f4f1ea] px-3 py-6 sm:px-6">
      <main className="relative flex w-full max-w-4xl flex-1 items-center justify-center">
        {/* 스케치북 노트 프레임 */}
        <div className="relative flex w-full min-h-[560px] rounded-r-2xl rounded-l-md border-2 border-zinc-900 bg-[#fbfaf7] shadow-[6px_6px_0px_#18181b]">
          {/* 좌측 스프링 제본 */}
          <div
            aria-hidden="true"
            className="hidden sm:flex w-10 shrink-0 flex-col items-center justify-evenly border-r border-zinc-300 bg-[#f6f4ee] py-6 rounded-l-md"
          >
            {Array.from({ length: 12 }).map((_, idx) => (
              <span
                key={idx}
                className="h-3 w-5 rounded-full border-2 border-zinc-800 bg-white shadow-[1px_1px_0px_#18181b]"
              />
            ))}
          </div>

          {/* 중앙 로그인 카드 영역 */}
          <div className="flex flex-1 flex-col items-center justify-center px-4 py-8 sm:px-10">
            <div className="mb-4 text-center">
              <h1 className="text-lg font-bold tracking-tight text-zinc-900">
                나의 비밀 화원
              </h1>
              <p className="text-xs text-zinc-500 mt-0.5">
                나만의 작은 성장 기록 스케치북
              </p>
            </div>
            <LoginForm />
          </div>

          {/* 우측 인덱스 탭 장식 */}
          <div
            aria-hidden="true"
            className="hidden md:flex flex-col gap-1.5 pt-10 -mr-7 shrink-0"
          >
            {["화원", "기록", "가계", "일기", "도감"].map((label, idx) => (
              <span
                key={label}
                className={`rounded-r-lg border border-l-0 border-zinc-900 px-2 py-2 text-[10px] font-bold writing-mode-vertical ${
                  idx === 0
                    ? "bg-zinc-900 text-white"
                    : "bg-[#f6f4ee] text-zinc-600"
                }`}
                style={{ writingMode: "vertical-rl" }}
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      </main>
      <DoodleCrewFooter preset="paper" />
    </div>
  );
}
