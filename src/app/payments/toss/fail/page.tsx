"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

function TossFailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const code = searchParams.get("code") ?? "PAYMENT_FAILED";
  const message =
    searchParams.get("message") ?? "결제가 취소되었거나 실패했습니다.";
  const orderId = searchParams.get("orderId") ?? "";

  return (
    <main className="min-h-screen bg-[#fbfaf7] flex items-center justify-center p-4 text-zinc-900">
      <div className="sketch-box w-full max-w-md bg-white p-6 space-y-5 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-zinc-900 bg-[#fbfaf7]">
          <AlertCircle className="h-6 w-6 text-red-600" />
        </div>

        <div className="space-y-1.5">
          <h1 className="text-base font-bold">결제가 완료되지 않았습니다</h1>
          <p className="text-xs text-red-600">{message}</p>
          <p className="text-[11px] text-zinc-500">오류 코드: {code}</p>
          {orderId && (
            <p className="text-[11px] text-zinc-400">주문번호: {orderId}</p>
          )}
        </div>

        <Button
          type="button"
          onClick={() => router.push("/garden?shopTab=branches&topup=fail")}
          className="w-full rounded-xl bg-zinc-900 text-white hover:bg-zinc-800 text-xs gap-1.5"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>화원으로 돌아가기</span>
        </Button>
      </div>
    </main>
  );
}

export default function TossFailPage() {
  return (
    <Suspense
      fallback={
        <main className="min-h-screen bg-[#fbfaf7] flex items-center justify-center p-4 text-zinc-900">
          <div className="sketch-box w-full max-w-md bg-white p-6 text-center text-xs text-zinc-500">
            결제 결과를 불러오는 중...
          </div>
        </main>
      }
    >
      <TossFailContent />
    </Suspense>
  );
}
