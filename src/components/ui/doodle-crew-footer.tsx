"use client";

import React from "react";
import { cn } from "@/lib/utils";

interface DoodleCrewFooterProps {
  preset?: "paper" | "minimal";
  className?: string;
}

export function DoodleCrewFooter({
  preset = "paper",
  className,
}: DoodleCrewFooterProps) {
  return (
    <footer
      className={cn(
        "w-full border-t border-zinc-800/20 py-6 px-4 mt-auto",
        preset === "paper" ? "bg-[#fbfaf7]/90" : "bg-white",
        className
      )}
    >
      <div className="mx-auto max-w-5xl flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-zinc-600">
        <div className="flex items-center gap-3">
          {/* 흑백 선화 새싹 도안 */}
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="text-zinc-900 shrink-0"
            aria-hidden="true"
          >
            <path d="M12 21V11" />
            <path d="M12 13C12 9 15 6 19 6C19 10 16 13 12 13Z" />
            <path d="M12 15C12 11 9 8 5 8C5 12 8 15 12 15Z" />
            <path d="M7 21H17" />
          </svg>
          <div>
            <p className="font-semibold text-zinc-900">
              나의 비밀 화원 · 나의 성장 기록
            </p>
            <p className="text-zinc-500">
              작은 선이 모여 숲이 되는 나만의 스케치북
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 text-zinc-500">
          <span>종이 위 흑백 선화 에디션</span>
          <span aria-hidden="true">·</span>
          <span>© 2026 Secret Garden</span>
        </div>
      </div>
    </footer>
  );
}
