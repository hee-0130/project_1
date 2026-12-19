"use client";

import { useEffect, useState } from "react";
import { Mail, MailOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { FutureLetter } from "@/components/garden/mailbox-dialog";

interface LetterArrivalOverlayProps {
  letter: FutureLetter | null;
  remainingCount: number;
  onCloseAndMarkOpened: (letterId: string) => Promise<void>;
}

export function LetterArrivalOverlay({
  letter,
  remainingCount,
  onCloseAndMarkOpened,
}: LetterArrivalOverlayProps) {
  const [phase, setPhase] = useState<"envelope" | "opened">("envelope");
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (!letter) return;
    setPhase("envelope");
    setClosing(false);

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const timer = window.setTimeout(
      () => {
        setPhase("opened");
      },
      prefersReduced ? 150 : 800
    );

    return () => window.clearTimeout(timer);
  }, [letter]);

  if (!letter) return null;

  async function handleClose() {
    if (!letter || closing) return;
    setClosing(true);
    await onCloseAndMarkOpened(letter.id);
    setClosing(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/55 backdrop-blur-[2px] p-4">
      {phase === "envelope" ? (
        <div className="sketch-box bg-[#fbfaf7] px-8 py-7 text-center space-y-3 max-w-sm w-full animate-in fade-in zoom-in-95 duration-300">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-zinc-900 bg-white">
            <Mail className="h-7 w-7 text-zinc-900 animate-pulse" />
          </div>
          <p className="text-sm font-bold text-zinc-900">
            과거의 나에게서 편지가 도착했어요
          </p>
          <p className="text-xs text-zinc-500">봉투를 여는 중...</p>
        </div>
      ) : (
        <div className="sketch-box bg-[#fbfaf7] p-5 sm:p-7 max-w-lg w-full space-y-4 animate-in fade-in duration-300">
          <div className="flex items-center justify-between border-b border-dashed border-zinc-300 pb-2.5">
            <div className="flex items-center gap-2 text-xs font-bold text-zinc-900">
              <MailOpen className="h-4 w-4" />
              <span>도착한 편지</span>
            </div>
            <span className="text-[11px] text-zinc-500">
              {new Date(letter.created_at).toLocaleDateString("ko-KR")} 작성 ·{" "}
              {letter.deliver_on} 도착
            </span>
          </div>

          <div
            className="boil-frame rounded-xl bg-[#fbfaf7] p-5 sm:p-6 space-y-3 max-h-[55vh] overflow-y-auto bg-cover bg-center"
            style={{
              backgroundImage: `linear-gradient(rgba(251, 250, 247, 0.88), rgba(251, 250, 247, 0.88)), url('/writing%20pad.png')`,
            }}
          >
            <h3 className="text-lg font-bold text-zinc-900">
              {letter.title || "미래의 나에게"}
            </h3>
            <p className="whitespace-pre-wrap text-sm leading-7 text-zinc-800">
              {letter.body}
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <Button
              type="button"
              disabled={closing}
              onClick={handleClose}
              className="bg-zinc-900 text-white hover:bg-zinc-800 rounded-full text-xs px-5"
            >
              {closing
                ? "정리 중..."
                : remainingCount > 0
                  ? `편지 접고 다음 편지 보기 (${remainingCount}통 남음)`
                  : "편지 접고 화원 보기"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
