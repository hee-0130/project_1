import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isAdminSessionValid } from "@/lib/auth/admin-session";
import type { Profile } from "@/lib/types/garden";
import { Badge } from "@/components/ui/badge";
import { LogoutButton } from "@/components/auth/logout-button";
import { DoodleCrewFooter } from "@/components/ui/doodle-crew-footer";
import { AdminMessagesPanel } from "@/components/admin/admin-messages-panel";
import { AdminShopAnimalsPanel } from "@/components/admin/admin-shop-animals-panel";
import { AdminGardenEditor } from "@/components/admin/admin-garden-editor";
import { AdminCurrencyPanel } from "@/components/admin/admin-currency-panel";
import { AdminHealthPanel } from "@/components/admin/admin-health-panel";
import { AdminAuditLogsPanel } from "@/components/admin/admin-audit-logs-panel";

export const instant = false;

export default async function AdminPage() {
  await connection();
  const hasAdminCookie = await isAdminSessionValid();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let myNickname = "관리자";

  if (!hasAdminCookie) {
    if (!user) {
      redirect("/login");
    }

    const { data: myProfile } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle<Profile>();

    if (myProfile?.role !== "admin") {
      redirect("/garden");
    }
    myNickname = myProfile.nickname;
  }

  const admin = createAdminClient();

  const [
    { data: allProfiles },
    { count: lifeGoalsCount },
    { count: hobbyFlowersCount },
    { count: diariesCount },
    { count: ledgersCount },
  ] = await Promise.all([
    admin
      .from("profiles")
      .select("id, nickname, auth_type, role, created_at")
      .order("created_at", { ascending: false }),
    admin.from("life_goals").select("*", { count: "exact", head: true }),
    admin.from("hobby_flowers").select("*", { count: "exact", head: true }),
    admin.from("diaries").select("*", { count: "exact", head: true }),
    admin.from("ledgers").select("*", { count: "exact", head: true }),
  ]);

  const users = allProfiles ?? [];
  const totalUsers = users.length;
  const googleCount = users.filter((u) => u.auth_type === "google").length;
  const guestCount = users.filter((u) => u.auth_type === "guest").length;

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b border-zinc-800/20 bg-[#fbfaf7]/90">
        <div className="mx-auto max-w-5xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold tracking-tight text-zinc-900">
              관리자 대시보드
            </h1>
            <Badge
              variant="outline"
              className="border-zinc-900 bg-white text-zinc-900 rounded-full"
            >
              관리자 · {myNickname}
            </Badge>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/garden"
              className="inline-flex items-center gap-1 rounded-full border border-zinc-900 bg-white px-3 py-1 text-xs font-medium text-zinc-900 hover:bg-zinc-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>내 화원</span>
            </Link>
            <LogoutButton />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 space-y-6">
        {/* 요약 카드 */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
          <div className="sketch-box p-4">
            <p className="text-xs text-zinc-500">전체 가입자</p>
            <p className="mt-1 text-2xl font-bold text-zinc-900">{totalUsers}</p>
            <p className="mt-1 text-[11px] text-zinc-500">
              구글 {googleCount} · 게스트 {guestCount}
            </p>
          </div>

          <div className="sketch-box p-4">
            <p className="text-xs text-zinc-500">인생 목표 나무</p>
            <p className="mt-1 text-2xl font-bold text-zinc-900">
              {lifeGoalsCount ?? 0}
            </p>
          </div>

          <div className="sketch-box p-4">
            <p className="text-xs text-zinc-500">취미 꽃</p>
            <p className="mt-1 text-2xl font-bold text-zinc-900">
              {hobbyFlowersCount ?? 0}
            </p>
          </div>

          <div className="sketch-box p-4">
            <p className="text-xs text-zinc-500">감정 일기</p>
            <p className="mt-1 text-2xl font-bold text-zinc-900">
              {diariesCount ?? 0}
            </p>
          </div>

          <div className="sketch-box p-4">
            <p className="text-xs text-zinc-500">가계부 기록</p>
            <p className="mt-1 text-2xl font-bold text-zinc-900">
              {ledgersCount ?? 0}
            </p>
          </div>
        </section>

        {/* 사용자 목록 테이블 */}
        <section className="sketch-box p-5">
          <div className="flex items-center gap-2 mb-4">
            <Users className="h-4 w-4 text-zinc-900" />
            <h2 className="text-base font-bold text-zinc-900">가입자 목록</h2>
          </div>

          {users.length === 0 ? (
            <p className="text-sm text-zinc-500 py-6 text-center">
              아직 가입한 사용자가 없습니다.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-zinc-300 text-xs text-zinc-500">
                    <th className="py-2 pr-4 font-medium">닉네임</th>
                    <th className="py-2 pr-4 font-medium">로그인 유형</th>
                    <th className="py-2 pr-4 font-medium">권한</th>
                    <th className="py-2 font-medium">가입일</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-4 font-medium text-zinc-900">
                        {u.nickname}
                      </td>
                      <td className="py-2.5 pr-4 text-zinc-600">{u.auth_type}</td>
                      <td className="py-2.5 pr-4">
                        <Badge
                          variant="outline"
                          className="border-zinc-400 text-zinc-700 font-normal"
                        >
                          {u.role}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-zinc-500 text-xs">
                        {new Date(u.created_at).toLocaleDateString("ko-KR")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <AdminGardenEditor />
        <AdminShopAnimalsPanel />
        <AdminCurrencyPanel />
        <AdminHealthPanel />
        <AdminAuditLogsPanel />
        <AdminMessagesPanel />
      </main>

      <DoodleCrewFooter preset="paper" />
    </div>
  );
}
