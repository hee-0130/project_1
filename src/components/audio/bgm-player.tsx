"use client";

import { useEffect, useRef, useState } from "react";
import { Volume1, Volume2, VolumeX } from "lucide-react";
import { useAuth } from "@/components/auth/auth-context";

const BGM_VOLUME_KEY = "sg_bgm_volume";
const BGM_MUTED_KEY = "sg_bgm_muted";
const DEFAULT_VOLUME = 0.4;

export function BgmPlayer() {
  const { user, isLoading } = useAuth();
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [volume, setVolume] = useState<number>(DEFAULT_VOLUME);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [needsInteraction, setNeedsInteraction] = useState<boolean>(false);

  // 저장된 볼륨/음소거 설정 불러오기
  useEffect(() => {
    try {
      const savedVol = localStorage.getItem(BGM_VOLUME_KEY);
      if (savedVol !== null) {
        const parsed = Number(savedVol);
        if (!Number.isNaN(parsed) && parsed >= 0 && parsed <= 1) {
          setVolume(parsed);
        }
      }
      const savedMuted = localStorage.getItem(BGM_MUTED_KEY);
      if (savedMuted !== null) {
        setIsMuted(savedMuted === "true");
      }
    } catch {
      // localStorage 접근 불가 시 기본값 유지
    }
  }, []);

  // 오디오 볼륨 및 음소거 동기화
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
    audio.muted = isMuted;
  }, [volume, isMuted]);

  // 로그인 상태에 따른 BGM 재생/정지
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isLoading || !user) {
      audio.pause();
      audio.currentTime = 0;
      setNeedsInteraction(false);
      return;
    }

    audio.loop = true;
    audio.volume = volume;
    audio.muted = isMuted;

    const tryPlay = () => {
      audio
        .play()
        .then(() => {
          setNeedsInteraction(false);
        })
        .catch(() => {
          // 브라우저 자동재생 정책으로 차단된 경우 첫 상호작용 시 재생
          setNeedsInteraction(true);
        });
    };

    tryPlay();
  }, [user, isLoading]);

  // 자동재생 차단 시 첫 클릭/키 입력으로 재생 재개
  useEffect(() => {
    if (!needsInteraction || !user) return;

    const handleFirstInteraction = () => {
      const audio = audioRef.current;
      if (!audio) return;
      audio
        .play()
        .then(() => {
          setNeedsInteraction(false);
        })
        .catch(() => {
          // 여전히 차단된 경우 무시
        });
    };

    window.addEventListener("pointerdown", handleFirstInteraction, { once: true });
    window.addEventListener("keydown", handleFirstInteraction, { once: true });

    return () => {
      window.removeEventListener("pointerdown", handleFirstInteraction);
      window.removeEventListener("keydown", handleFirstInteraction);
    };
  }, [needsInteraction, user]);

  const toggleMute = () => {
    setIsMuted((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(BGM_MUTED_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVol = Number(e.target.value);
    setVolume(nextVol);
    if (nextVol > 0 && isMuted) {
      setIsMuted(false);
      try {
        localStorage.setItem(BGM_MUTED_KEY, "false");
      } catch {
        // ignore
      }
    }
    try {
      localStorage.setItem(BGM_VOLUME_KEY, String(nextVol));
    } catch {
      // ignore
    }
  };

  if (isLoading || !user) {
    return <audio ref={audioRef} src="/bgm.mp3" preload="auto" />;
  }

  const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2;

  return (
    <>
      <audio ref={audioRef} src="/bgm.mp3" preload="auto" />
      <div
        className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-full border border-neutral-800/80 bg-[#fbf8f1]/95 px-3 py-1.5 shadow-sm backdrop-blur-sm"
        aria-label="배경음악 컨트롤"
      >
        <button
          type="button"
          onClick={toggleMute}
          title={isMuted ? "음소거 해제" : "음소거"}
          aria-label={isMuted ? "음소거 해제" : "음소거"}
          className="flex h-6 w-6 items-center justify-center rounded-full text-neutral-800 transition-colors hover:bg-neutral-200/70"
        >
          <VolumeIcon className="h-4 w-4" />
        </button>

        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={isMuted ? 0 : volume}
          onChange={handleVolumeChange}
          aria-label="배경음악 볼륨"
          className="h-1.5 w-20 cursor-pointer accent-neutral-800"
        />

        <span className="w-8 text-right text-[11px] font-medium tabular-nums text-neutral-700">
          {isMuted ? "0%" : `${Math.round(volume * 100)}%`}
        </span>
      </div>
    </>
  );
}
