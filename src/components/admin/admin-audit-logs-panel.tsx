"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, X } from "lucide-react";

interface AuditLogRow {
  id: string;
  admin_id: string;
  action: string;
  target_type: string;
  target_id: string | null;
  before_json: unknown;
  after_json: unknown;
  note: string | null;
  created_at: string;
}

const ACTION_LABELS: Record<string, string> = {
  shop_animal_update: "상점 동물 수정",
  wallet_grant: "재화 지급",
  wallet_deduct: "재화 회수",
  message_reply: "우체통 답장",
  garden_layout_save: "화원 레이아웃 저장",
  branch_policy_update: "충전 정책 변경",
};

export function AdminAuditLogsPanel() {
  const [logs, setLogs] = useState<AuditLogRow[]>([]);
  const [actionFilter, setActionFilter] = useState("all");
  const [limit, setLimit] = useState(30);
  const [selected, setSelected] = useState<AuditLogRow | null>(null);

  const loadLogs = useCallback(async () => {
    const params = new URLSearchParams({
      action: actionFilter,
      limit: String(limit),
    });
    const res = await fetch(`/api/admin/audit-logs?${params.toString()}`, {
      cache: "no-store",
    });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data?.logs)) {
      setLogs(data.logs);
    }
  }, [actionFilter, limit]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  return (
    <section className="sketch-box p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-zinc-900" />
          <h2 className="text-base font-bold text-zinc-900">관리자 감사 로그 (admin_audit_logs)</h2>
        </div>

        <select
          value={actionFilter}
          onChange={(e) => setActionFilter(e.target.value)}
          className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs"
        >
          <option value="all">전체 액션</option>
          {Object.entries(ACTION_LABELS).map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-zinc-300 text-zinc-500">
              <th className="py-2 pr-3 font-medium">일시</th>
              <th className="py-2 pr-3 font-medium">관리자</th>
              <th className="py-2 pr-3 font-medium">액션</th>
              <th className="py-2 pr-3 font-medium">대상</th>
              <th className="py-2 font-medium">메모</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200">
            {logs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-6 text-center text-zinc-500">
                  기록된 감사 로그가 없습니다.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr
                  key={log.id}
                  onClick={() => setSelected(log)}
                  className="cursor-pointer hover:bg-zinc-50"
                >
                  <td className="py-2 pr-3 text-zinc-500 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleString("ko-KR")}
                  </td>
                  <td className="py-2 pr-3 font-mono text-[11px] text-zinc-700">{log.admin_id}</td>
                  <td className="py-2 pr-3">
                    <span className="rounded-full border border-zinc-300 bg-zinc-50 px-2 py-0.5 text-[10px] font-medium text-zinc-800">
                      {ACTION_LABELS[log.action] ?? log.action}
                    </span>
                  </td>
                  <td className="py-2 pr-3 text-zinc-700">
                    {log.target_type}
                    {log.target_id ? ` (${log.target_id})` : ""}
                  </td>
                  <td className="py-2 text-zinc-500 truncate max-w-[200px]">{log.note ?? "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {logs.length >= limit && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setLimit((prev) => prev + 30)}
            className="rounded-full border border-zinc-300 bg-white px-4 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
          >
            더 보기
          </button>
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="sketch-box w-full max-w-2xl bg-white p-5 space-y-4 max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-zinc-900">
                변경 전 / 변경 후 비교 ({ACTION_LABELS[selected.action] ?? selected.action})
              </h3>
              <button type="button" onClick={() => setSelected(null)}>
                <X className="h-4 w-4 text-zinc-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                <p className="font-bold text-zinc-700 mb-1">변경 전 (before_json)</p>
                <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-zinc-600">
                  {JSON.stringify(selected.before_json, null, 2) ?? "null"}
                </pre>
              </div>
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3">
                <p className="font-bold text-zinc-700 mb-1">변경 후 (after_json)</p>
                <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-zinc-800">
                  {JSON.stringify(selected.after_json, null, 2) ?? "null"}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
