"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, HelpCircle, Sparkles, X } from "lucide-react";

interface OnboardingTutorialModalProps {
  open: boolean;
  onComplete: () => void;
  onSkip: () => void;
}

interface TutorialStep {
  title: string;
  description: string;
  tip: string;
  preview: ReactNode;
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: "나의 비밀 화원 시작하기",
    description:
      "중앙의 인생 목표 나무, 취미 꽃, 방문 동물, 개미굴이 어우러진 나만의 성장 스케치북이에요.",
    tip: "노트 프레임 안의 모든 요소를 키우고 꾸미며 매일의 노력을 기록해 보세요.",
    preview: (
      <div className="rounded-xl border border-zinc-400 bg-white p-3 text-[11px] text-zinc-700">
        <div className="flex items-center justify-between border-b border-dashed border-zinc-300 pb-1.5 font-semibold text-zinc-900">
          <span>🌳 인생 목표 나무</span>
          <span>🌸 취미 꽃 · 🐾 동물 · 🐜 개미굴</span>
        </div>
        <p className="mt-2 text-center text-[10px] text-zinc-500">
          지면선 위에 나무와 꽃이 자라고, 동물 친구들이 놀러 와요
        </p>
      </div>
    ),
  },
  {
    title: "목표 · 취미 설정",
    description:
      "인생 목표와 나무 품종(5종), AI 추천 세부 목표, 취미 꽃(6종)을 등록해요.",
    tip: "하단 '목표 · 취미 설정' 버튼에서 언제든 수정·추가할 수 있어요.",
    preview: (
      <div className="rounded-xl border border-zinc-400 bg-white p-3 text-[11px]">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-[#fbfaf7] px-3 py-1 font-semibold text-zinc-900">
          ⚙️ 목표 · 취미 설정
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-zinc-600">
          <span className="rounded bg-[#eef5e3] px-2 py-0.5">나무 5종</span>
          <span className="rounded bg-[#eef5e3] px-2 py-0.5">AI 세부 목표 추천</span>
          <span className="rounded bg-[#eef5e3] px-2 py-0.5">취미 꽃 6종</span>
        </div>
      </div>
    ),
  },
  {
    title: "목표 기록하고 물주기",
    description:
      "투자 시간(분) 또는 금액(원)을 기록하면 나무와 꽃이 자라고 물주기 연출이 실행돼요.",
    tip: "하단의 '목표 기록하고 물주기' 버튼을 눌러 오늘의 노력을 남겨보세요.",
    preview: (
      <div className="rounded-xl border border-zinc-400 bg-white p-3 text-[11px]">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-zinc-800 bg-[#e9f1dc] px-3 py-1 font-semibold text-[#355216]">
          💧 목표 기록하고 물주기
        </div>
        <p className="mt-2 text-[10px] text-zinc-600">
          예: &ldquo;영어 회화 30분, 교재비 15,000원&rdquo; → 성장률 + 가계부 자동 반영
        </p>
      </div>
    ),
  },
  {
    title: "만개 나무 노트 & 새 나무 심기",
    description:
      "100% 만개한 나무를 하나의 노트로 아카이브하고 새로운 인생 목표 나무를 심을 수 있어요.",
    tip: "보관된 나무의 기록은 '성장 기록' 탭의 '완료된 나무 노트'에서 언제든 다시 볼 수 있어요.",
    preview: (
      <div className="rounded-xl border border-zinc-400 bg-white p-3 text-[11px]">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#4d6b2a] px-3 py-1 font-semibold text-white">
          ✨ 만개 보관 & 새 나무 심기
        </div>
        <p className="mt-2 text-[10px] text-zinc-600">
          5단계 만개 나무 → 노트로 보관 → 1단계 새싹 나무 시작
        </p>
      </div>
    ),
  },
  {
    title: "작은 새(little bird) & 팻말",
    description:
      "팻말 위 작은 새를 누르면 전체 성장 현황과 세부 목표·취미 달성률을 한눈에 볼 수 있어요.",
    tip: "팻말에는 AI가 요약한 1~4글자 핵심 목표 키워드가 표시돼요.",
    preview: (
      <div className="rounded-xl border border-zinc-400 bg-white p-3 text-[11px] flex items-center justify-between">
        <span className="font-semibold text-zinc-900">🐦 작은 새 클릭</span>
        <span className="rounded-lg border border-zinc-300 bg-[#fbfaf7] px-2.5 py-1 text-[10px] text-zinc-600">
          전체 성장 요약 모달 열림
        </span>
      </div>
    ),
  },
  {
    title: "감정 일기 & 하늘 날씨",
    description:
      "상단 구름/해 버튼이나 '일기장' 탭에서 일기를 쓰면 AI가 감정에 맞춰 화원 날씨를 바꿔줘요.",
    tip: "맑음·흐림·비·안개 날씨에 따라 특별한 날씨 동물 친구가 찾아오기도 해요.",
    preview: (
      <div className="rounded-xl border border-zinc-400 bg-white p-3 text-[11px] flex items-center justify-between">
        <span className="rounded-full border border-zinc-300 bg-[#fbfaf7] px-2.5 py-1 font-semibold">
          ☀️ / ☁️ 일기 쓰기
        </span>
        <span className="text-[10px] text-zinc-600">AI 감정 분석 → 하늘 날씨 전환</span>
      </div>
    ),
  },
  {
    title: "개미굴 가계부",
    description:
      "활동 기록 시 입력한 금액이 자동으로 기록되고, 달력(📅)으로 날짜별 수입·지출을 확인해요.",
    tip: "화원 속 개미굴을 누르거나 '가계부' 탭에서 직접 내역을 추가·수정할 수 있어요.",
    preview: (
      <div className="rounded-xl border border-zinc-400 bg-white p-3 text-[11px] flex items-center justify-between">
        <span className="font-semibold text-zinc-900">🐜 개미굴 · 📅 달력</span>
        <span className="text-[10px] text-zinc-600">자동 지출 연동 & 월별 요약</span>
      </div>
    ),
  },
  {
    title: "우체통(mailbox) 편지",
    description:
      "미래의 나에게 편지 보내기(도착일 우선 개봉)와 관리자에게 문의/건의 편지를 보낼 수 있어요.",
    tip: "화원 속 우체통을 클릭하면 편지함과 작성 창이 열려요.",
    preview: (
      <div className="rounded-xl border border-zinc-400 bg-white p-3 text-[11px] flex items-center justify-between">
        <span className="font-semibold text-zinc-900">📮 우체통</span>
        <span className="text-[10px] text-zinc-600">미래 편지 · 관리자 문의함</span>
      </div>
    ),
  },
  {
    title: "그날의 퀴즈 · 동물 상점 · 꾸미기 모드",
    description:
      "매일 퀴즈로 나뭇잎을 모아 상점 동물을 초대하고, '꾸미기 모드'로 꽃·동물·소품 위치를 꾸며요.",
    tip: "꾸미기 모드에서는 크기(scale)와 겹침 순서(zIndex)까지 자유롭게 조절해 저장할 수 있어요.",
    preview: (
      <div className="rounded-xl border border-zinc-400 bg-white p-3 text-[11px] flex flex-wrap gap-1.5">
        <span className="rounded-full border border-zinc-400 px-2.5 py-0.5 font-semibold">
          🍃 그날의 퀴즈
        </span>
        <span className="rounded-full border border-zinc-400 px-2.5 py-0.5 font-semibold">
          🛍️ 동물 상점
        </span>
        <span className="rounded-full border border-zinc-800 bg-[#e9f1dc] px-2.5 py-0.5 font-semibold text-[#355216]">
          🎨 꾸미기 모드
        </span>
      </div>
    ),
  },
  {
    title: "우측 노트 탭 & 성장 도감",
    description:
      "'화원', '성장 기록', '가계부', '일기장', '성장 도감' 5개 탭으로 이동하며 17종 방문 친구를 모아보세요.",
    tip: "이제 나만의 비밀 화원을 가꾸러 떠나볼까요?",
    preview: (
      <div className="rounded-xl border border-zinc-400 bg-white p-3 text-[10px] flex flex-wrap gap-1.5 font-semibold text-zinc-800">
        <span className="rounded border border-zinc-800 bg-[#fbfaf7] px-2 py-0.5">화원</span>
        <span className="rounded border border-zinc-300 px-2 py-0.5">성장 기록</span>
        <span className="rounded border border-zinc-300 px-2 py-0.5">가계부</span>
        <span className="rounded border border-zinc-300 px-2 py-0.5">일기장</span>
        <span className="rounded border border-zinc-300 px-2 py-0.5">성장 도감</span>
      </div>
    ),
  },
];

export function OnboardingTutorialModal({
  open,
  onComplete,
  onSkip,
}: OnboardingTutorialModalProps) {
  const [stepIndex, setStepIndex] = useState(0);

  if (!open) return null;

  const current = TUTORIAL_STEPS[stepIndex];
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div className="relative max-h-[85vh] w-full max-w-md overflow-y-auto rounded-2xl border-2 border-[#434a39] bg-[#fdfaf0] p-5 text-[#2d3324] shadow-xl">
        <div className="absolute right-3.5 top-3.5 flex items-center gap-1.5">
          <button
            type="button"
            onClick={onSkip}
            className="rounded px-1.5 py-0.5 text-[11px] text-zinc-500 hover:bg-[#ebe5d1] hover:text-zinc-800 cursor-pointer"
          >
            건너뛰기
          </button>
          <button
            type="button"
            onClick={onSkip}
            className="rounded-full p-1 text-zinc-500 hover:bg-[#ebe5d1] cursor-pointer"
            aria-label="튜토리얼 닫기"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e6efd8] text-[#4d6b2a]">
            <Sparkles className="h-4 w-4" />
          </div>
          <span className="text-xs font-bold text-[#4d6b2a]">
            비밀 화원 가이드 ({stepIndex + 1} / {TUTORIAL_STEPS.length})
          </span>
        </div>

        <h3 className="text-base font-bold text-zinc-900">{current.title}</h3>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-700">
          {current.description}
        </p>

        <div className="mt-3">{current.preview}</div>

        <div className="mt-3 rounded-xl border border-[#d7d0b8] bg-[#f5f0e1] px-3 py-2 text-[11px] text-[#4e5640]">
          <HelpCircle className="mr-1 inline h-3.5 w-3.5 text-[#4d6b2a]" />
          {current.tip}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1">
            {TUTORIAL_STEPS.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStepIndex(idx)}
                aria-label={`${idx + 1}페이지로 이동`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === stepIndex
                    ? "w-4 bg-[#4d6b2a]"
                    : "w-2 bg-zinc-300 hover:bg-zinc-400"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {stepIndex > 0 && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-zinc-400 bg-white px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                이전
              </button>
            )}
            {isLast ? (
              <button
                type="button"
                onClick={() => {
                  setStepIndex(0);
                  onComplete();
                }}
                className="rounded-lg bg-[#4d6b2a] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#3f5821] cursor-pointer"
              >
                화원 시작하기
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setStepIndex((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1))
                }
                className="inline-flex items-center gap-1 rounded-lg bg-[#4d6b2a] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#3f5821] cursor-pointer"
              >
                다음
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
