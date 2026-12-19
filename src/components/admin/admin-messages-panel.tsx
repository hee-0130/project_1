"use client";

import { useEffect, useState } from "react";
import { Check, Mail, MailOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface AdminMessage {
  id: string;
  user_id: string | null;
  sender_name: string | null;
  category: string;
  title: string | null;
  body: string;
  status: "unread" | "read";
  created_at: string;
  read_at: string | null;
}

export function AdminMessagesPanel() {
  const [messages, setMessages] = useState<AdminMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "unread" | "read">("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<AdminMessage | null>(
    null
  );

  useEffect(() => {
    fetch("/api/admin/messages")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data?.messages)) {
          setMessages(data.messages);
        }
      })
      .catch(() => null)
      .finally(() => setLoading(false));
  }, []);

  async function toggleStatus(msg: AdminMessage) {
    const nextStatus = msg.status === "unread" ? "read" : "unread";
    setUpdatingId(msg.id);
    try {
      const res = await fetch("/api/admin/messages", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: msg.id, status: nextStatus }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? data.message : m))
        );
        setSelectedMessage((prev) =>
          prev?.id === msg.id ? data.message : prev
        );
      }
    } finally {
      setUpdatingId(null);
    }
  }

  function openMessage(msg: AdminMessage) {
    setSelectedMessage(msg);
    if (msg.status === "unread") {
      void toggleStatus(msg);
    }
  }
  const filtered = messages.filter((m) =>
    filter === "all" ? true : m.status === filter
  );
  const unreadCount = messages.filter((m) => m.status === "unread").length;

  return (
    <section className="sketch-box p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Mail className="h-4 w-4 text-zinc-900" />
          <h2 className="text-base font-bold text-zinc-900">
            우체통 편지함 ({messages.length})
          </h2>
          {unreadCount > 0 && (
            <Badge className="bg-zinc-900 text-white text-[11px]">
              안 읽음 {unreadCount}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {(
            [
              { id: "all", label: "전체" },
              { id: "unread", label: "안 읽음" },
              { id: "read", label: "읽음" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-full border px-3 py-1 text-xs font-medium cursor-pointer transition ${
                filter === tab.id
                  ? "border-zinc-900 bg-zinc-900 text-white"
                  : "border-zinc-300 bg-white text-zinc-700 hover:border-zinc-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <p className="text-xs text-zinc-500 py-4">편지를 불러오는 중...</p>
      ) : filtered.length === 0 ? (
        <p className="text-xs text-zinc-500 py-4">
          해당하는 편지가 없습니다.
        </p>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((msg) => (
            <div
              key={msg.id}
              onClick={() => openMessage(msg)}
              className={`sketch-box-soft p-3.5 space-y-2 cursor-pointer transition hover:bg-zinc-50 ${
                msg.status === "unread" ? "bg-[#fbfaf7]" : "bg-white"
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge
                    variant="outline"
                    className="border-zinc-900 text-zinc-900 text-[10px]"
                  >
                    {msg.category}
                  </Badge>
                  <span className="text-xs font-bold text-zinc-900">
                    {msg.title || "(제목 없음)"}
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    · {msg.sender_name || "익명"}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-zinc-400">
                    {new Date(msg.created_at).toLocaleString("ko-KR", {
                      month: "short",
                      day: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={updatingId === msg.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      void toggleStatus(msg);
                    }}
                    className="h-7 rounded-full border-zinc-900 text-[11px] px-2.5"
                  >
                    {msg.status === "unread" ? (
                      <>
                        <Check className="h-3 w-3 mr-1" />
                        읽음 처리
                      </>
                    ) : (
                      <>
                        <MailOpen className="h-3 w-3 mr-1" />
                        읽음
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <p className="whitespace-pre-wrap text-xs leading-6 text-zinc-800">
                {msg.body}
              </p>
            </div>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(selectedMessage)}
        onOpenChange={(open) => !open && setSelectedMessage(null)}
      >
        <DialogContent className="sketch-box sm:max-w-lg bg-[#fbfaf7] text-zinc-900">
          {selectedMessage && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2 text-base font-bold text-zinc-900">
                  <MailOpen className="h-4 w-4" />
                  <span>{selectedMessage.title || "(제목 없음)"}</span>
                </DialogTitle>
              </DialogHeader>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
                <span>
                  분류: <strong className="text-zinc-900">{selectedMessage.category}</strong> · 보낸 사람:{" "}
                  <strong className="text-zinc-900">
                    {selectedMessage.sender_name || "익명"}
                  </strong>
                </span>
                <span>
                  {new Date(selectedMessage.created_at).toLocaleString("ko-KR")}
                </span>
              </div>

              <div
                className="boil-frame rounded-xl bg-[#fbfaf7] p-5 space-y-2 max-h-[55vh] overflow-y-auto bg-cover bg-center"
                style={{
                  backgroundImage: `linear-gradient(rgba(251, 250, 247, 0.88), rgba(251, 250, 247, 0.88)), url('/writing%20pad.png')`,
                }}
              >
                <p className="whitespace-pre-wrap text-sm leading-7 text-zinc-800">
                  {selectedMessage.body}
                </p>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
