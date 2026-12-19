"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, ShieldCheck, Sparkles, User } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function LoginForm() {
  const router = useRouter();
  const supabase = createClient();

  // 게스트 로그인 상태
  const [nickname, setNickname] = useState("");
  const [pin, setPin] = useState("");
  const [guestLoading, setGuestLoading] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);

  // 관리자 로그인 상태
  const [adminPassword, setAdminPassword] = useState("");
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  // 구글 로그인 상태
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [isExpired, setIsExpired] = useState(false);

  useEffect(() => {
    setIsExpired(
      new URLSearchParams(window.location.search).get("reason") === "expired"
    );
  }, []);

  async function handleGoogleLogin() {
    setGoogleLoading(true);
    setGoogleError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) {
      setGoogleError("구글 로그인 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      setGoogleLoading(false);
    }
  }

  async function handleGuestSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGuestLoading(true);
    setGuestError(null);

    try {
      const res = await fetch("/api/auth/guest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nickname, pin }),
      });
      const data = await res.json();

      if (!res.ok) {
        setGuestError(data.error ?? "게스트 로그인에 실패했습니다.");
        setGuestLoading(false);
        return;
      }

      router.push(data.redirectTo || "/garden");
      router.refresh();
    } catch {
      setGuestError("네트워크 오류가 발생했습니다.");
      setGuestLoading(false);
    }
  }

  async function handleAdminSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAdminLoading(true);
    setAdminError(null);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: adminPassword }),
      });
      const data = await res.json();

      if (!res.ok) {
        setAdminError(data.error ?? "관리자 비밀번호가 올바르지 않습니다.");
        setAdminLoading(false);
        return;
      }

      router.push(data.redirectTo || "/admin");
      router.refresh();
    } catch {
      setAdminError("네트워크 오류가 발생했습니다.");
      setAdminLoading(false);
    }
  }

  return (
    <div className="sketch-box w-full max-w-md p-6 sm:p-8">
      <div className="mb-6 text-center space-y-2">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-zinc-900 bg-[#fbfaf7]">
          {/* 흑백 선화 화원 나무 아이콘 */}
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M12 22v-8" />
            <path d="M12 14c-3.5 0-6-2.5-6-6 0-2.5 2-5 6-5s6 2.5 6 5c0 3.5-2.5 6-6 6Z" />
            <path d="M7 22h10" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          나의 비밀 화원
        </h1>
        <p className="text-sm text-zinc-600">
          부제: 나의 성장 기록 · 오늘의 선을 그려보세요
        </p>
      </div>

      {/* 구글 로그인 */}
      {isExpired && (
        <div className="mb-4 rounded-xl border border-zinc-900 bg-[#fbfaf7] px-3 py-2 text-center text-xs font-medium text-zinc-900">
          일정 시간이 지나 자동 로그아웃되었습니다.
        </div>
      )}
      <div className="mb-6 space-y-2">
        <Button
          type="button"
          variant="outline"
          onClick={handleGoogleLogin}
          disabled={googleLoading}
          className="w-full h-11 border-2 border-zinc-900 bg-white text-zinc-900 hover:bg-zinc-100 rounded-xl font-medium"
        >
          <Sparkles className="h-4 w-4 mr-2" />
          {googleLoading ? "구글로 이동 중..." : "Google 로그인"}
        </Button>
        {googleError && (
          <p className="text-xs text-red-600 text-center">{googleError}</p>
        )}
      </div>

      <div className="relative my-5">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-dashed border-zinc-300" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-white px-3 text-zinc-500">또는 직접 입장</span>
        </div>
      </div>

      <Tabs defaultValue="guest" className="w-full">
        <TabsList className="grid w-full grid-cols-2 bg-zinc-100 p-1 rounded-xl border border-zinc-300">
          <TabsTrigger
            value="guest"
            className="rounded-lg data-[state=active]:bg-white data-[state=active]:text-zinc-900 data-[state=active]:shadow-xs"
          >
            <User className="h-3.5 w-3.5 mr-1.5" />
            게스트 입장
          </TabsTrigger>
          <TabsTrigger
            value="admin"
            className="rounded-lg data-[state=active]:bg-white data-[state=active]:text-zinc-900 data-[state=active]:shadow-xs"
          >
            <ShieldCheck className="h-3.5 w-3.5 mr-1.5" />
            관리자
          </TabsTrigger>
        </TabsList>

        <TabsContent value="guest" className="mt-4">
          <form onSubmit={handleGuestSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="guest-nickname">닉네임</Label>
              <Input
                id="guest-nickname"
                placeholder="예: 새벽정원사"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                required
                minLength={2}
                maxLength={20}
                className="border-zinc-800 rounded-xl bg-[#fbfaf7]"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="guest-pin">숫자 6자리 PIN</Label>
              <Input
                id="guest-pin"
                type="password"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                placeholder="••••••"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                required
                className="border-zinc-800 rounded-xl bg-[#fbfaf7] tracking-widest"
              />
              <p className="text-[11px] text-zinc-500">
                처음 방문이면 새 화원이 열리고, 재방문이면 기존 화원으로 이어집니다.
              </p>
            </div>

            {guestError && (
              <p className="text-xs text-red-600 font-medium">{guestError}</p>
            )}

            <Button
              type="submit"
              disabled={guestLoading}
              className="w-full h-10 bg-zinc-900 text-white hover:bg-zinc-800 rounded-xl"
            >
              <KeyRound className="h-4 w-4 mr-1.5" />
              {guestLoading ? "확인 중..." : "게스트로 화원 열기"}
            </Button>
          </form>
        </TabsContent>

        <TabsContent value="admin" className="mt-4">
          <form onSubmit={handleAdminSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="admin-password">관리자 비밀번호</Label>
              <Input
                id="admin-password"
                type="password"
                placeholder="비밀번호 입력"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                required
                className="border-zinc-800 rounded-xl bg-[#fbfaf7]"
              />
            </div>

            {adminError && (
              <p className="text-xs text-red-600 font-medium">{adminError}</p>
            )}

            <Button
              type="submit"
              disabled={adminLoading}
              className="w-full h-10 bg-zinc-900 text-white hover:bg-zinc-800 rounded-xl"
            >
              <ShieldCheck className="h-4 w-4 mr-1.5" />
              {adminLoading ? "인증 중..." : "관리자 입장"}
            </Button>
          </form>
        </TabsContent>
      </Tabs>
    </div>
  );
}
