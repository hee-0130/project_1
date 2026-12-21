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

  // 외부(헤더 컨트롤 등)에서 음소거/볼륨 상태 변경 시 동기화
  useEffect(() => {
    const handleMuteChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ muted: boolean }>;
      if (typeof customEvent.detail?.muted === "boolean") {
        setIsMuted(customEvent.detail.muted);
      }
    };
    const handleVolumeSync = (e: Event) => {
      const customEvent = e as CustomEvent<{ volume: number }>;
      if (
        typeof customEvent.detail?.volume === "number" &&
        !Number.isNaN(customEvent.detail.volume)
      ) {
        setVolume(customEvent.detail.volume);
      }
    };
    window.addEventListener("sg-bgm-mute-change", handleMuteChange);
    window.addEventListener("sg-bgm-volume-change", handleVolumeSync);
    return () => {
      window.removeEventListener("sg-bgm-mute-change", handleMuteChange);
      window.removeEventListener("sg-bgm-volume-change", handleVolumeSync);
    };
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
      window.dispatchEvent(new CustomEvent("sg-bgm-mute-change", { detail: { muted: next } }));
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
      window.dispatchEvent(new CustomEvent("sg-bgm-mute-change", { detail: { muted: false } }));
    }
    try {
      localStorage.setItem(BGM_VOLUME_KEY, String(nextVol));
    } catch {
      // ignore
    }
    window.dispatchEvent(new CustomEvent("sg-bgm-volume-change", { detail: { volume: nextVol } }));
  };

  return <audio ref={audioRef} src="/bgm.mp3" preload="auto" />;
}
