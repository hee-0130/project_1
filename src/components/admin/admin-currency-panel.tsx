"use client";

import { useCallback, useEffect, useState } from "react";
import { Coins, History, Search } from "lucide-react";

interface AdminWalletUser {
  id: string;
  nickname: string;
  auth_type: string;
  leaves: number;
  branches: number;
}

interface AdminCurrencyTx {
  id: string;
  user_id: string;
  nickname: string;
  currency: "leaves" | "branches";
  delta: number;
  reason: string;
  note: string | null;
  created_at: string;
}

const REASON_LABELS: Record<string, string> = {
  daily_quiz_reward: "일일 퀴즈 보상",
  branch_purchase: "나뭇가지 충전",
  animal_purchase: "동물 상점 구매",
  admin_grant: "관리자 지급",
  admin_deduct: "관리자 회수",
};

export function AdminCurrencyPanel() {
  const [users, setUsers] = useState<AdminWalletUser[]>([]);
  const [transactions, setTransactions] = useState<AdminCurrencyTx[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [currencyFilter, setCurrencyFilter] = useState<"all" | "leaves" | "branches">("all");
  const [reasonFilter, setReasonFilter] = useState("all");
  const [limit, setLimit] = useState(30);

  const [selectedUserId, setSelectedUserId] = useState("");
  const [currency, setCurrency] = useState<"leaves" | "branches">("leaves");
  const [action, setAction] = useState<"grant" | "deduct">("grant");
  const [amount, setAmount] = useState("10");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [policy, setPolicy] = useState({
    default_branches_per_1000_krw: 1,
    max_branches_per_1000_krw: 2,
    min_amount_krw: 1000,
    max_single_amount_krw: 100000,
  });
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [policyMsg, setPolicyMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const params = new URLSearchParams({
      q: searchQuery,
      currency: currencyFilter,
      reason: reasonFilter,
      limit: String(limit),
    });
    const res = await fetch(`/api/admin/wallets?${params.toString()}`, { cache: "no-store" });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data?.users)) {
      setUsers(data.users);
      if (!selectedUserId && data.users.length > 0) {
        setSelectedUserId(data.users[0].id);
      }
    }
    if (Array.isArray(data?.transactions)) {
      setTransactions(data.transactions);
    }
  }, [searchQuery, currencyFilter, reasonFilter, limit, selectedUserId]);

  useEffect(() => {
    loadData();
    fetch("/api/admin/branch-policy", { cache: "no-store" })
      .then((res) => res.json())
      .then((d) => {
        if (d?.policy) {
          setPolicy({
            default_branches_per_1000_krw: Number(d.policy.default_branches_per_1000_krw ?? 1),
            max_branches_per_1000_krw: Number(d.policy.max_branches_per_1000_krw ?? 2),
            min_amount_krw: Number(d.policy.min_amount_krw ?? 1000),
            max_single_amount_krw: Number(d.policy.max_single_amount_krw ?? 100000),
          });
        }
      })
      .catch(() => {});
  }, [loadData]);

  async function handleSavePolicy(e: React.FormEvent) {
    e.preventDefault();
    setSavingPolicy(true);
    setPolicyMsg(null);
    try {
      const res = await fetch("/api/admin/branch-policy", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(policy),
      });
      const data = await res.json();
      if (!res.ok) {
        setPolicyMsg(data?.error ?? "정책 저장에 실패했습니다.");
      } else {
        setPolicyMsg("나뭇가지 충전 상한 정책이 저장되었습니다.");
      }
    } finally {
      setSavingPolicy(false);
    }
  }

  const selectedUser = users.find((u) => u.id === selectedUserId) ?? users[0];

  async function handleSubmitWallet(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/admin/wallets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: selectedUser.id,
          currency,
          action,
          amount: Number(amount),
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data?.error ?? "처리에 실패했습니다.");
        return;
      }
      setStatusMsg(
        `${selectedUser.nickname}님에게 ${currency === "leaves" ? "나뭇잎" : "나뭇가지"} ${
          action === "grant" ? "지급" : "회수"
        } 완료 (잔액: 잎 ${data.leaves} / 가지 ${data.branches})`
      );
      setNote("");
      await loadData();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* A-2. 나뭇가지 충전 정책(상한) */}
      <section className="sketch-box p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-zinc-900">나뭇가지 충전 정책 (상한)</h2>
        </div>
        {policyMsg && (
          <div className="rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-800">
            {policyMsg}
          </div>
        )}
        <form onSubmit={handleSavePolicy} className="grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs items-end">
          <label className="space-y-1">
            <span className="text-zinc-600 font-medium">1,000원당 기본 가지</span>
            <input
              type="number"
              step={0.1}
              min={0.1}
              value={policy.default_branches_per_1000_krw}
              onChange={(e) =>
                setPolicy((p) => ({ ...p, default_branches_per_1000_krw: Number(e.target.value) }))
              }
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-600 font-medium">1,000원당 최대 상한</span>
            <input
              type="number"
              step={0.1}
              min={0.1}
              value={policy.max_branches_per_1000_krw}
              onChange={(e) =>
                setPolicy((p) => ({ ...p, max_branches_per_1000_krw: Number(e.target.value) }))
              }
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-600 font-medium">1회 최소 금액(원)</span>
            <input
              type="number"
              step={100}
              min={100}
              value={policy.min_amount_krw}
              onChange={(e) => setPolicy((p) => ({ ...p, min_amount_krw: Number(e.target.value) }))}
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2"
            />
          </label>
          <label className="space-y-1">
            <span className="text-zinc-600 font-medium">1회 최대 금액(원)</span>
            <input
              type="number"
              step={1000}
              min={1000}
              value={policy.max_single_amount_krw}
              onChange={(e) =>
                setPolicy((p) => ({ ...p, max_single_amount_krw: Number(e.target.value) }))
              }
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2"
            />
          </label>
          <button
            type="submit"
            disabled={savingPolicy}
            className="rounded-lg border border-zinc-900 bg-zinc-900 px-3 py-2 font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {savingPolicy ? "저장 중..." : "정책 저장"}
          </button>
        </form>
      </section>

      {/* B. 수동 재화 지급 / 회수 */}
      <section className="sketch-box p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Coins className="h-4 w-4 text-zinc-900" />
          <h2 className="text-base font-bold text-zinc-900">수동 재화 지급 / 회수</h2>
        </div>

        {statusMsg && (
          <div className="rounded-lg border border-zinc-300 bg-zinc-50 px-3 py-2 text-xs text-zinc-800">
            {statusMsg}
          </div>
        )}

        <form onSubmit={handleSubmitWallet} className="grid grid-cols-1 md:grid-cols-6 gap-3 text-xs items-end">
          <div className="md:col-span-2 space-y-1">
            <label className="text-zinc-600 font-medium">대상 이용자</label>
            <select
              value={selectedUser?.id ?? ""}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nickname} ({u.auth_type}) · 잎 {u.leaves} / 가지 {u.branches}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-zinc-600 font-medium">재화</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value as "leaves" | "branches")}
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2"
            >
              <option value="leaves">나뭇잎</option>
              <option value="branches">나뭇가지</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-zinc-600 font-medium">구분</label>
            <select
              value={action}
              onChange={(e) => setAction(e.target.value as "grant" | "deduct")}
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2"
            >
              <option value="grant">지급 (+)</option>
              <option value="deduct">회수 (-)</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-zinc-600 font-medium">수량</label>
            <input
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-2"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !selectedUser}
            className="rounded-lg border border-zinc-900 bg-zinc-900 px-3 py-2 font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {submitting ? "처리 중..." : "반영하기"}
          </button>

          <div className="md:col-span-6 space-y-1">
            <label className="text-zinc-600 font-medium">사유 메모 (선택/권장)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="예: 이벤트 보상 지급, 오류 회수 등"
              className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5"
            />
          </div>
        </form>
      </section>

      {/* C. 재화 거래 로그 조회 */}
      <section className="sketch-box p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-zinc-900" />
            <h2 className="text-base font-bold text-zinc-900">재화 거래 로그 (currency_transactions)</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="이용자 닉네임/ID 검색"
                className="rounded-lg border border-zinc-300 bg-white pl-8 pr-2.5 py-1.5"
              />
            </div>

            <select
              value={currencyFilter}
              onChange={(e) => setCurrencyFilter(e.target.value as "all" | "leaves" | "branches")}
              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5"
            >
              <option value="all">전체 재화</option>
              <option value="leaves">나뭇잎</option>
              <option value="branches">나뭇가지</option>
            </select>

            <select
              value={reasonFilter}
              onChange={(e) => setReasonFilter(e.target.value)}
              className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5"
            >
              <option value="all">전체 사유</option>
              {Object.entries(REASON_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-zinc-300 text-zinc-500">
                <th className="py-2 pr-3 font-medium">일시</th>
                <th className="py-2 pr-3 font-medium">이용자</th>
                <th className="py-2 pr-3 font-medium">재화</th>
                <th className="py-2 pr-3 font-medium">변동</th>
                <th className="py-2 font-medium">사유 / 메모</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-zinc-500">
                    거래 내역이 없습니다.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2 pr-3 text-zinc-500 whitespace-nowrap">
                      {new Date(tx.created_at).toLocaleString("ko-KR")}
                    </td>
                    <td className="py-2 pr-3 font-medium text-zinc-900">{tx.nickname}</td>
                    <td className="py-2 pr-3 text-zinc-700">
                      {tx.currency === "leaves" ? "나뭇잎" : "나뭇가지"}
                    </td>
                    <td
                      className={`py-2 pr-3 font-bold ${
                        tx.delta >= 0 ? "text-emerald-700" : "text-red-600"
                      }`}
                    >
                      {tx.delta >= 0 ? `+${tx.delta}` : tx.delta}
                    </td>
                    <td className="py-2 text-zinc-700">
                      <span>{REASON_LABELS[tx.reason] ?? tx.reason}</span>
                      {tx.note && <span className="ml-2 text-zinc-500">· {tx.note}</span>}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {transactions.length >= limit && (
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
      </section>
    </div>
  );
}
