"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    try {
      await Promise.all([
        fetch("/api/auth/logout", { method: "POST" }),
        fetch("/api/admin/logout", { method: "POST" }),
      ]);
      router.push("/login");
      router.refresh();
    } finally {
      setLoading(false);
    }
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={handleLogout}
      disabled={loading}
      className="border-zinc-900 bg-white text-zinc-900 hover:bg-zinc-100 rounded-full gap-1.5"
    >
      <LogOut className="h-3.5 w-3.5" />
      <span>{loading ? "나가는 중..." : "로그아웃"}</span>
    </Button>
  );
}
