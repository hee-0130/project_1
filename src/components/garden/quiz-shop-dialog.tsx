"use client";

import { useEffect, useState } from "react";
import { Check, HelpCircle, ShoppingBag, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CURRENCY_ICONS,
  SHOP_ANIMALS,
  type ShopAnimalCode,
} from "@/lib/garden/shop-catalog";
import { loadTossPayments } from "@tosspayments/tosspayments-sdk";
import { normalizeAssetKey } from "@/lib/garden/layout-presets";

export interface OwnedShopAnimal {
  id: string;
  animal_code: ShopAnimalCode;
  is_equipped: boolean;
  purchased_at: string;
}

interface QuizAttempt {
  id: string;
  quiz_date: string;
  goal_snapshot?: string | null;
  question: string;
  options: string[];
  selected_index: number | null;
  is_correct: boolean | null;
  reward_granted: boolean;
}

interface QuizShopDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  localToday: string;
  wallet: { leaves: number; branches: number };
  ownedAnimals: OwnedShopAnimal[];
  isGuest: boolean;
  onWalletChange: (wallet: { leaves: number; branches: number }) => void;
  onOwnedAnimalsChange: (animals: OwnedShopAnimal[]) => void;
}

export function QuizShopDialog({
  open,
  onOpenChange,
  localToday,
  wallet,
  ownedAnimals,
  isGuest,
  onWalletChange,
  onOwnedAnimalsChange,
}: QuizShopDialogProps) {
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null);
  const [quizError, setQuizError] = useState<string | null>(null);
  const [loadingQuiz, setLoadingQuiz] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [shopBusyCode, setShopBusyCode] = useState<string | null>(null);
  const [shopError, setShopError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || isGuest) return;
    setLoadingQuiz(true);
    setQuizError(null);
    fetch(`/api/quiz/today?date=${encodeURIComponent(localToday)}`)
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setQuizError(`오류 (${res.status}): ${data?.error ?? "퀴즈 API 요청 실패"}`);
          return;
        }
        if (data?.quiz) {
          setAttempt(data.quiz);
        } else if (data?.isGuest) {
          setQuizError("게스트 모드에서는 일일 퀴즈 저장이 제한됩니다.");
        } else if (data?.error) {
          setQuizError(data.error);
        }
      })
      .catch((err) => {
        setQuizError(`네트워크 오류: ${err instanceof Error ? err.message : "요청 실패"}`);
      })
      .finally(() => setLoadingQuiz(false));
  }, [open, isGuest, localToday]);

  async function handleAnswer(idx: number) {
    if (!attempt || attempt.selected_index !== null || answering) return;
    setAnswering(true);
    try {
      const res = await fetch("/api/quiz/answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quiz_id: attempt.id, selected_index: idx }),
      });
      const data = await res.json();
      if (res.ok && data.quiz) {
        setAttempt(data.quiz);
        if (typeof data.leaves === "number") {
          onWalletChange({ ...wallet, leaves: data.leaves });
        }
      }
    } finally {
      setAnswering(false);
    }
  }

  async function handleBuy(item: (typeof SHOP_ANIMALS)[number]) {
    setShopBusyCode(item.code);
    setShopError(null);
    try {
      const res = await fetch("/api/shop/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          animal_key: item.code,
          currency: item.currency,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setShopError(data.error ?? "구매에 실패했습니다.");
        return;
      }
      if (data.wallet) onWalletChange(data.wallet);
      if (data.animal) onOwnedAnimalsChange([...ownedAnimals, data.animal]);
    } finally {
      setShopBusyCode(null);
    }
  }

  const [charging, setCharging] = useState(false);
  const [chargeMessage, setChargeMessage] = useState<string | null>(null);
  const [tiers, setTiers] = useState<Array<{ amount_krw: number; branches: number }>>([
    { amount_krw: 1000, branches: 1 },
    { amount_krw: 3000, branches: 3 },
    { amount_krw: 5000, branches: 6 },
    { amount_krw: 10000, branches: 12 },
  ]);
  const [customAmountKrw, setCustomAmountKrw] = useState<number>(5000);
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    if (!open || isGuest) return;
    fetch("/api/shop/branches/prefs")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.tiers) && data.tiers.length > 0) {
          setTiers(data.tiers);
        }
      })
      .catch(() => null);
  }, [open, isGuest]);

  const sortedTiers = [...tiers].sort((a, b) => a.amount_krw - b.amount_krw);
  const matchedTier = [...sortedTiers]
    .reverse()
    .find((t) => customAmountKrw >= t.amount_krw);
  const estimatedBranches = matchedTier
    ? Math.max(
        1,
        Math.floor((customAmountKrw / matchedTier.amount_krw) * matchedTier.branches)
      )
    : Math.max(1, Math.floor(customAmountKrw / 1000));

  async function handleSavePrefs() {
    setSavingPrefs(true);
    setChargeMessage(null);
    try {
      const res = await fetch("/api/shop/branches/prefs", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tiers }),
      });
      if (res.ok) {
        setChargeMessage("금액별 나뭇가지 설정이 저장되었어요!");
      }
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleTossBranchCharge(amountKrw: number) {
    setCharging(true);
    setChargeMessage(null);
    try {
      const clientKey = process.env.NEXT_PUBLIC_TOSS_CLIENT_KEY;
      if (!clientKey) {
        setChargeMessage("결제 클라이언트 키(NEXT_PUBLIC_TOSS_CLIENT_KEY)가 설정되지 않았습니다.");
        return;
      }

      const res = await fetch("/api/payments/toss/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount_krw: amountKrw,
          custom_tiers_json: tiers,
          rate_mode: "custom_tiers",
        }),
      });
      const orderData = await res.json().catch(() => ({}));
      if (!res.ok) {
        setChargeMessage(orderData.error ?? "주문 생성에 실패했습니다.");
        return;
      }

      const tossPayments = await loadTossPayments(clientKey);
      const payment = tossPayments.payment({
        customerKey: orderData.customerKey,
      });

      await payment.requestPayment({
        method: "CARD",
        amount: {
          currency: "KRW",
          value: orderData.amount,
        },
        orderId: orderData.orderId,
        orderName: orderData.orderName,
        successUrl: `${window.location.origin}/payments/toss/success`,
        failUrl: `${window.location.origin}/payments/toss/fail`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "결제창 호출에 실패했습니다.";
      setChargeMessage(msg);
    } finally {
      setCharging(false);
    }
  }

  async function handleToggleEquip(code: ShopAnimalCode, current: boolean) {
    setShopBusyCode(code);
    setShopError(null);
    try {
      const res = await fetch("/api/shop", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle",
          animal_code: code,
          is_equipped: !current,
        }),
      });
      const data = await res.json();
      if (res.ok && data.animal) {
        onOwnedAnimalsChange(
          ownedAnimals.map((a) => (a.animal_code === code ? data.animal : a))
        );
      }
    } finally {
      setShopBusyCode(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sketch-box sm:max-w-lg max-h-[88vh] overflow-y-auto bg-[#fbfaf7] text-zinc-900">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2 text-base font-bold text-zinc-900 pr-6">
            <span className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              <span>그날의 퀴즈 · 동물 상점</span>
            </span>
            <span className="flex items-center gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-1 rounded-full border border-zinc-900 bg-white px-2.5 py-0.5">
                <img
                  src={CURRENCY_ICONS.leaves}
                  alt="나뭇잎"
                  className="h-3.5 w-3.5 object-contain"
                />
                {wallet.leaves}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-zinc-900 bg-white px-2.5 py-0.5">
                <img
                  src={CURRENCY_ICONS.branches}
                  alt="나뭇가지"
                  className="h-3.5 w-3.5 object-contain"
                />
                {wallet.branches}
              </span>
            </span>
          </DialogTitle>
        </DialogHeader>

        {isGuest && (
          <div className="rounded-xl border border-zinc-900 bg-white px-3 py-2 text-xs text-zinc-700">
            게스트 모드에서는 퀴즈 보상 및 동물 상점을 이용할 수 없습니다.
            Google 로그인 후 이용해 주세요.
          </div>
        )}

        <Tabs defaultValue="quiz" className="w-full">
          <TabsList className="grid w-full grid-cols-3 border border-zinc-900 bg-white">
            <TabsTrigger
              value="quiz"
              className="data-[state=active]:bg-zinc-900 data-[state=active]:text-white text-xs"
            >
              그날의 퀴즈
            </TabsTrigger>
            <TabsTrigger
              value="shop"
              className="data-[state=active]:bg-zinc-900 data-[state=active]:text-white text-xs"
            >
              동물 상점
            </TabsTrigger>
            <TabsTrigger
              value="charge"
              className="data-[state=active]:bg-zinc-900 data-[state=active]:text-white text-xs"
            >
              나뭇가지 충전
            </TabsTrigger>
          </TabsList>

          {/* 그날의 퀴즈 */}
          <TabsContent value="quiz" className="mt-4 space-y-3">
            {loadingQuiz ? (
              <p className="text-xs text-zinc-500 py-6 text-center">
                오늘의 퀴즈를 불러오는 중...
              </p>
            ) : !attempt ? (
              <p className="text-xs text-zinc-500 py-6 text-center">
                {quizError ?? "오늘의 퀴즈를 준비할 수 없습니다."}
              </p>
            ) : (
              <div className="boil-frame rounded-xl bg-white p-4 space-y-3">
                <div className="flex items-center justify-between text-[11px] text-zinc-500">
                  <span className="flex items-center gap-1 font-semibold text-zinc-900">
                    <HelpCircle className="h-3.5 w-3.5" />
                    오늘의 성장 퀴즈 ({attempt.quiz_date})
                  </span>
                  <span>정답 시 나뭇잎 +1</span>
                </div>

                <p className="text-sm font-bold text-zinc-900 leading-relaxed">
                  {attempt.question}
                </p>

                <div className="space-y-2">
                  {attempt.options.map((opt, idx) => {
                    const answered = attempt.selected_index !== null;
                    const isSelected = attempt.selected_index === idx;
                    const isCorrectSelected =
                      answered && isSelected && Boolean(attempt.is_correct);

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={answered || answering}
                        onClick={() => void handleAnswer(idx)}
                        className={`w-full text-left rounded-xl border px-3 py-2.5 text-xs transition cursor-pointer flex items-center justify-between gap-2 ${
                          answered
                            ? isCorrectSelected
                              ? "border-zinc-900 bg-zinc-900 text-white font-semibold"
                              : isSelected
                                ? "border-zinc-400 bg-zinc-100 text-zinc-500 line-through"
                                : "border-zinc-200 bg-white text-zinc-400"
                            : "border-zinc-900 bg-[#fbfaf7] text-zinc-900 hover:bg-zinc-100"
                        }`}
                      >
                        <span>
                          {idx + 1}. {opt}
                        </span>
                        {isCorrectSelected && (
                          <Check className="h-3.5 w-3.5 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {attempt.selected_index !== null && (
                  <div className="flex items-center gap-1.5 rounded-xl border border-zinc-900 bg-[#fbfaf7] px-3 py-2 text-xs font-medium text-zinc-900">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {attempt.is_correct
                        ? "정답이에요! 오늘의 나뭇잎 +1개를 받았어요."
                        : "아쉽지만 오답이에요. 내일 다시 도전해 보세요!"}
                    </span>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* 동물 상점 */}
          <TabsContent value="shop" className="mt-4 space-y-3">
            {shopError && <p className="text-xs text-red-600">{shopError}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SHOP_ANIMALS.map((item) => {
                const owned = ownedAnimals.find(
                  (a) =>
                    normalizeAssetKey(a.animal_code) ===
                    normalizeAssetKey(item.code)
                );
                const busy = shopBusyCode === item.code;

                return (
                  <div
                    key={item.code}
                    className="sketch-box-soft bg-white p-3.5 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-dashed border-zinc-300 bg-[#fbfaf7] p-1.5">
                        <img
                          src={item.imagePath}
                          alt={item.name}
                          className="max-h-12 w-auto object-contain"
                        />
                      </div>
                      <div className="min-w-0">
                        <h4 className="text-xs font-bold text-zinc-900">
                          {item.name}
                        </h4>
                        <p className="text-[11px] text-zinc-500 mt-0.5 line-clamp-2">
                          {item.description}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-dashed border-zinc-200">
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-zinc-900">
                        <img
                          src={CURRENCY_ICONS[item.currency]}
                          alt={item.currency === "leaves" ? "나뭇잎" : "나뭇가지"}
                          className="h-3.5 w-3.5 object-contain"
                        />
                        {item.price}
                      </span>

                      {owned ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-zinc-900 bg-[#fbfaf7] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-900">
                          <Check className="h-3 w-3" />
                          화원에서 함께 중
                        </span>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          disabled={busy || isGuest}
                          onClick={() => void handleBuy(item)}
                          className="h-7 rounded-full bg-zinc-900 text-white hover:bg-zinc-800 text-[11px] px-3"
                        >
                          {busy ? "구매 중..." : "입양하기"}
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </TabsContent>

          {/* 나뭇가지 충전 */}
          <TabsContent value="charge" className="mt-4 space-y-3">
            <div className="boil-frame rounded-xl bg-white p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <img
                    src={CURRENCY_ICONS.branches}
                    alt="나뭇가지"
                    className="h-5 w-5 object-contain"
                  />
                  <h4 className="text-sm font-bold text-zinc-900">
                    나뭇가지 충전 요금표
                  </h4>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {sortedTiers.map((tier, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-center text-xs"
                  >
                    <div className="font-bold text-zinc-900">
                      {tier.amount_krw.toLocaleString("ko-KR")}원
                    </div>
                    <div className="text-[11px] text-zinc-600 mt-0.5">
                      나뭇가지 {tier.branches}개
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-dashed border-zinc-200 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-medium text-zinc-700">직접 금액 입력:</span>
                  <input
                    type="number"
                    min={100}
                    step={100}
                    value={customAmountKrw}
                    onChange={(e) =>
                      setCustomAmountKrw(Math.max(100, Number(e.target.value) || 100))
                    }
                    className="h-8 w-28 rounded border border-zinc-900 px-2 text-xs"
                  />
                  <span>원 → 예상</span>
                  <strong className="text-zinc-900">{estimatedBranches}개</strong>
                  <Button
                    type="button"
                    size="sm"
                    disabled={charging || isGuest}
                    onClick={() => void handleTossBranchCharge(customAmountKrw)}
                    className="h-8 rounded-full bg-zinc-900 text-white text-xs px-3 ml-auto"
                  >
                    {charging ? "결제 준비 중..." : "충전"}
                  </Button>
                </div>
                {isGuest && (
                  <p className="text-[11px] text-zinc-500">
                    게스트 계정에서는 결제가 지원되지 않습니다. Google 계정으로 로그인해 주세요.
                  </p>
                )}
              </div>

              {chargeMessage && (
                <p className="text-xs font-medium text-zinc-900">
                  {chargeMessage}
                </p>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
