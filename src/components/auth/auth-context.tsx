"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const LAST_ACTIVE_KEY = "sg_last_active_at";
const LOGOUT_SYNC_KEY = "sg_logout_sync";
const USER_IDLE_TIMEOUT_MS = 2 * 60 * 60 * 1000; // 2시간

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    let mounted = true;

    supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      setUser(data.user ?? null);
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      if (_event === "SIGNED_IN") {
        localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
      }
      setUser(session?.user ?? null);
      setIsLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  async function signInWithGoogle() {
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
      },
    });
  }

  async function signOut() {
    await supabase.auth.signOut();
    await fetch("/api/auth/logout", { method: "POST" });
    localStorage.removeItem(LAST_ACTIVE_KEY);
    localStorage.setItem(LOGOUT_SYNC_KEY, String(Date.now()));
    setUser(null);
  }

  // 구글·게스트 2시간 유휴 자동 로그아웃 (beforeunload/pagehide 미사용)
  useEffect(() => {
    if (!user) return;

    const touchActivity = () => {
      localStorage.setItem(LAST_ACTIVE_KEY, String(Date.now()));
    };

    const checkIdle = async (refreshOnActive = false) => {
      const raw = localStorage.getItem(LAST_ACTIVE_KEY);
      const parsed = raw ? Number(raw) : NaN;
      if (!Number.isFinite(parsed)) {
        touchActivity();
        return;
      }
      if (Date.now() - parsed > USER_IDLE_TIMEOUT_MS) {
        await supabase.auth.signOut();
        await fetch("/api/auth/logout", { method: "POST" });
        localStorage.removeItem(LAST_ACTIVE_KEY);
        localStorage.setItem(LOGOUT_SYNC_KEY, String(Date.now()));
        setUser(null);
        window.location.href = "/login?reason=expired";
        return;
      }
      if (refreshOnActive) {
        touchActivity();
      }
    };

    touchActivity();

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void checkIdle(true);
      }
    };

    const onFocus = () => {
      void checkIdle(true);
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key === LOGOUT_SYNC_KEY && e.newValue) {
        setUser(null);
        window.location.href = "/login?reason=expired";
      }
    };

    const events = ["pointerdown", "keydown", "scroll", "touchstart"] as const;
    events.forEach((ev) => window.addEventListener(ev, touchActivity, { passive: true }));
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    window.addEventListener("storage", onStorage);

    const timer = window.setInterval(() => {
      void checkIdle();
    }, 30 * 1000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, touchActivity));
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("storage", onStorage);
      window.clearInterval(timer);
    };
  }, [user, supabase]);

  return (
    <AuthContext.Provider value={{ user, isLoading, signInWithGoogle, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth는 AuthProvider 내부에서 사용해야 합니다.");
  }
  return ctx;
}
