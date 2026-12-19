"use client";

import { useEffect, useState } from "react";
import { RotateCw } from "lucide-react";

function checkShouldShowPortraitGuard(): boolean {
  if (typeof window === "undefined") return false;

  const vw = window.innerWidth;
  const vh = window.innerHeight;

  // 데스크톱 넓은 창 및 가로 모드 제외
  if (vw >= vh) return false;

  // 터치 기기(모바일/태블릿) 판별
  const isCoarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const hasTouch = navigator.maxTouchPoints > 0;
  const isNarrowMobile = Math.min(vw, vh) <= 768;

  if (!(isNarrowMobile && (isCoarsePointer || hasTouch))) {
    return false;
  }

  // 가상 키보드 오픈 시 오작동 방지
  const activeTag = document.activeElement?.tagName;
  if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") {
    return false;
  }
  if (window.visualViewport && window.visualViewport.height < vh * 0.75) {
    return false;
  }

  return true;
}

export function MobileOrientationGuard() {
  const [showGuard, setShowGuard] = useState(false);

  useEffect(() => {
    const update = () => {
      setShowGuard(checkShouldShowPortraitGuard());
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    window.visualViewport?.addEventListener("resize", update);

    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, []);

  if (!showGuard) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="화면 회전 안내"
      className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#fdfbf7] paper-canvas px-6 text-center text-zinc-900"
    >
      <div className="max-w-xs rounded-2xl border-2 border-zinc-900 bg-[#fbfaf7] px-7 py-8 shadow-[6px_6px_0_0_rgba(24,24,27,0.9)]">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border-2 border-zinc-900 bg-white">
          <RotateCw className="h-7 w-7 text-zinc-900 animate-spin" style={{ animationDuration: "4s" }} />
        </div>
        <h2 className="text-lg font-bold tracking-tight text-zinc-900">
          가로로 회전해 주세요
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-zinc-600">
          나의 비밀 화원 스케치북은 가로 화면에 최적화되어 있습니다.
          <br />
          기기를 가로로 돌리면 화원·도감·로그인 화면을 온전히 이용할 수 있어요.
        </p>
      </div>
    </div>
  );
}
