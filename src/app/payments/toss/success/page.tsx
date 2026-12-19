"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Check, Loader2, AlertCircle, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

function TossSuccessContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const paymentKey = searchParams.get("paymentKey") ?? "";
  const orderId = searchParams.get("orderId") ?? "";
  const amount = searchParams.get("amount") ?? "";

  const [status, setStatus] = useState<"loading" | "success" | "error">("loading");
  const [grantedBranches, setGrantedBranches] = useState<number>(0);
  const [alreadyPaid, setAlreadyPaid] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const confirmedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!paymentKey || !orderId || !amount) {
      setStatus("error");
      setErrorMsg("결제 확인에 필요한 정보가 부족합니다.");
      return;
    }
    if (confirmedRef.current === orderId) return;
    confirmedRef.current = orderId;

    async function confirmPayment() {
      try {
        const res = await fetch("/api/payments/toss/confirm", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            paymentKey,
            orderId,
            amount: Number(amount),
          }),
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
          setStatus("error");
          setErrorMsg(data.error ?? "결제 승인 처리에 실패했습니다.");
          return;
        }

        setGrantedBranches(Number(data.grantedBranches ?? 0));
        setAlreadyPaid(Boolean(data.alreadyPaid));
        setStatus("success");
      } catch {
        setStatus("error");
        setErrorMsg("네트워크 오류가 발생했습니다.");
      }
    }

    void confirmPayment();
  }, [paymentKey, orderId, amount]);

  return (
    <main className="min-h-screen bg-[#fbfaf7] flex items-center justify-center p-4 text-zinc-900">
      <div className="sketch-box w-full max-w-md bg-white p-6 space-y-5 text-center">
        {status === "loading" && (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-900 bg-[#fbfaf7]">
              <Loader2 className="h-5 w-5 animate-spin text-zinc-900" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-base font-bold">
                결제를 확인하고 나뭇가지를 심는 중...
              </h1>
              <p className="text-xs text-zinc-500">
                잠시만 기다려 주세요. 창을 닫지 마세요.
              </p>
            </div>
          </>
        )}

        {status === "success" && (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-900 bg-[#fbfaf7]">
              <Check className="h-6 w-6 text-zinc-900" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-base font-bold">
                나뭇가지 {grantedBranches}개 충전 완료!
              </h1>
              <p className="text-xs text-zinc-600">
                {alreadyPaid
                  ? "이미 승인 완료된 주문입니다. 중복 지급 없이 잔액이 유지됩니다."
                  : "결제가 정상적으로 승인되어 화원 지갑에 반영되었습니다."}
              </p>
              <p className="text-[11px] text-zinc-400">주문번호: {orderId}</p>
            </div>
            <Button
              type="button"
              onClick={() => router.push("/garden?shopTab=branches&topup=success")}
              className="w-full rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 text-xs gap-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>나의 비밀 화원으로 돌아가기</span>
            </Button>
          </>
        )}

        {status === "error" && (
          <>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-900 bg-[#fbfaf7]">
              <AlertCircle className="h-6 w-6 text-red-600" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-base font-bold">결제 승인에 실패했습니다</h1>
              <p className="text-xs text-red-600">{errorMsg}</p>
              {orderId && (
                <p className="text-[11px] text-zinc-400">주문번호: {orderId}</p>
              )}
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.push("/garden?shopTab=branches&topup=fail")}
              className="w-full rounded-xl border-zinc-900 text-xs gap-1.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>화원으로 돌아가기</span>
            </Button>
          </>
        )}
      </div>
    </main>
  );
}

export default function TossSuccessPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#fbfaf7] flex items-center justify-center p-4 text-zinc-900">
          <div className="sketch-box w-full max-w-md bg-white p-6 text-center text-xs text-zinc-500">
            결제 정보를 불러오는 중...
          </div>
        </main>
      }
    >
      <TossSuccessContent />
    </Suspense>
  );
}
