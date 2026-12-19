"use client";

import { useCallback, useEffect, useState } from "react";
import { Activity, RefreshCw } from "lucide-react";

type HealthStatus = "OK" | "WARN" | "ERROR";

interface HealthResponse {
  checkedAt: string;
  tables: Array<{ name: string; status: HealthStatus; detail: string }>;
  assets: Array<{ path: string; status: HealthStatus }>;
  env: Array<{ name: string; configured: boolean; status: HealthStatus; label: string }>;
}

function StatusBadge({ status, text }: { status: HealthStatus; text?: string }) {
  const cls =
    status === "OK"
      ? "border-emerald-300 bg-emerald-50 text-emerald-700"
      : status === "WARN"
      ? "border-amber-300 bg-amber-50 text-amber-700"
      : "border-red-300 bg-red-50 text-red-700";

  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${cls}`}>
      {text ?? status}
    </span>
  );
}

export function AdminHealthPanel() {
  const [data, setData] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const runCheck = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/health", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    runCheck();
  }, [runCheck]);

  return (
    <section className="sketch-box p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
            <Activity className="h-4 w-4" />
            시스템 상태 (헬스체크)
          </h2>
          {data?.checkedAt && (
            <p className="text-[11px] text-zinc-500 mt-0.5">
              마지막 점검: {new Date(data.checkedAt).toLocaleString("ko-KR")}
            </p>
          )}
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={runCheck}
          className="inline-flex items-center gap-1.5 rounded-full border border-zinc-900 bg-white px-3 py-1 text-xs font-medium text-zinc-900 hover:bg-zinc-100 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          새로고침
        </button>
      </div>

      {data && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl border border-zinc-200 bg-white p-3.5 space-y-2">
            <h3 className="font-bold text-zinc-900">Supabase 테이블 & 스키마</h3>
            <div className="space-y-1.5">
              {data.tables.map((t) => (
                <div key={t.name} className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[11px] text-zinc-700">{t.name}</span>
                  <StatusBadge status={t.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-3.5 space-y-2">
            <h3 className="font-bold text-zinc-900">필수 에셋 경로</h3>
            <div className="space-y-1.5">
              {data.assets.map((a) => (
                <div key={a.path} className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[11px] text-zinc-700">{a.path}</span>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-white p-3.5 space-y-2">
            <h3 className="font-bold text-zinc-900">환경변수 / AI 상태</h3>
            <div className="space-y-2">
              {data.env.map((e) => (
                <div key={e.name} className="flex items-center justify-between gap-2">
                  <span className="truncate text-[11px] text-zinc-700">{e.name}</span>
                  <StatusBadge status={e.status} text={e.label} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
