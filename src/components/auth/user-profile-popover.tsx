"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, User as UserIcon } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";

export function UserProfilePopover() {
  const { user, isLoading, signOut } = useAuth();
  const router = useRouter();

  if (isLoading) {
    return (
      <div className="h-8 w-8 rounded-full border border-zinc-300 bg-zinc-100 animate-pulse" />
    );
  }

  if (!user) {
    return (
      <Link
        href="/login"
        className="inline-flex items-center rounded-full border border-zinc-900 bg-white px-3.5 py-1 text-xs font-medium text-zinc-900 hover:bg-zinc-100"
      >
        로그인
      </Link>
    );
  }

  const avatarUrl =
    (user.user_metadata?.avatar_url as string | undefined) ||
    (user.user_metadata?.picture as string | undefined);
  const displayName =
    (user.user_metadata?.full_name as string | undefined) ||
    (user.user_metadata?.name as string | undefined) ||
    user.email?.split("@")[0] ||
    "사용자";

  async function handleSignOut() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="relative group inline-block">
      <button
        type="button"
        className="flex items-center gap-2 rounded-full border border-zinc-900 bg-white p-0.5 pr-2.5 text-xs font-medium text-zinc-900 hover:bg-zinc-100 cursor-pointer"
      >
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={avatarUrl}
            alt={displayName}
            className="h-7 w-7 rounded-full object-cover border border-zinc-300"
          />
        ) : (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-100 border border-zinc-300">
            <UserIcon className="h-3.5 w-3.5 text-zinc-700" />
          </span>
        )}
        <span className="max-w-[100px] truncate">{displayName}</span>
      </button>

      {/* 호버 시 아래에 나타나는 Sign out 팝오버 */}
      <div className="invisible opacity-0 group-hover:visible group-hover:opacity-100 transition-all duration-150 absolute right-0 top-full pt-1.5 z-50">
        <div className="w-44 rounded-xl border border-zinc-900 bg-white p-2 shadow-md space-y-1.5">
          <div className="px-2 py-1 border-b border-zinc-200">
            <p className="text-xs font-semibold text-zinc-900 truncate">
              {displayName}
            </p>
            {user.email && (
              <p className="text-[10px] text-zinc-500 truncate">{user.email}</p>
            )}
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs text-zinc-800 hover:bg-zinc-100 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
