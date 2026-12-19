"use client";

import { useState } from "react";
import { Lock, Mail, MailOpen, Send, Sparkles } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface FutureLetter {
  id: string;
  user_id: string;
  deliver_on: string;
  title: string | null;
  body: string;
  created_at: string;
  opened_at: string | null;
  is_opened: boolean;
}

interface MailboxDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  letters: FutureLetter[];
  isGuest: boolean;
  localToday: string;
  onLetterSent: (letter: FutureLetter) => void;
}

function getDdayLabel(deliverOn: string, localToday: string): string {
  const target = new Date(`${deliverOn}T00:00:00`);
  const today = new Date(`${localToday}T00:00:00`);
  const diffDays = Math.ceil(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays <= 0) return "D-Day";
  return `D-${diffDays}`;
}

export function MailboxDialog({
  open,
  onOpenChange,
  letters,
  isGuest,
  localToday,
  onLetterSent,
}: MailboxDialogProps) {
  const [deliverOn, setDeliverOn] = useState(localToday);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedOpenedLetter, setSelectedOpenedLetter] =
    useState<FutureLetter | null>(null);

  // 관리자에게 보내기 상태
  const [adminCategory, setAdminCategory] = useState<
    "문의" | "건의" | "버그 제보" | "기타"
  >("문의");
  const [adminTitle, setAdminTitle] = useState("");
  const [adminBody, setAdminBody] = useState("");
  const [adminSending, setAdminSending] = useState(false);
  const [adminSuccess, setAdminSuccess] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [sentAdminMessages, setSentAdminMessages] = useState<
    Array<{
      id: string;
      category: string;
      title: string | null;
      body: string;
      status: string;
      created_at: string;
    }>
  >([]);

  async function loadSentAdminMessages() {
    if (isGuest) return;
    const res = await fetch("/api/messages").catch(() => null);
    if (!res || !res.ok) return;
    const data = await res.json().catch(() => null);
    if (Array.isArray(data?.messages)) {
      setSentAdminMessages(data.messages);
    }
  }

  async function handleSendToAdmin(e: React.FormEvent) {
    e.preventDefault();
    setAdminSending(true);
    setAdminError(null);
    setAdminSuccess(false);

    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: adminCategory,
          title: adminTitle.trim() || null,
          body: adminBody.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAdminError(data.error ?? "전송에 실패했습니다.");
        setAdminSending(false);
        return;
      }

      setAdminSending(false);
      setAdminSuccess(true);
      setAdminTitle("");
      setAdminBody("");
      if (data.message) {
        setSentAdminMessages((prev) => [data.message, ...prev]);
      }
      window.setTimeout(() => setAdminSuccess(false), 2500);
    } catch {
      setAdminError("네트워크 오류가 발생했습니다.");
      setAdminSending(false);
    }
  }

  const pendingLetters = letters.filter((l) => !l.is_opened);
  const openedLetters = letters.filter((l) => l.is_opened);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (isGuest) {
      setError(
        "게스트 모드에서는 서버에 편지를 저장할 수 없습니다. Google 로그인 후 이용해 주세요."
      );
      return;
    }

    setSending(true);
    setError(null);
    setSendSuccess(false);

    try {
      const res = await fetch("/api/letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deliver_on: deliverOn,
          title: title.trim() || null,
          body: body.trim(),
          local_today: localToday,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "편지 전송에 실패했습니다.");
        setSending(false);
        return;
      }

      setSending(false);
      setSendSuccess(true);
      setTitle("");
      setBody("");
      onLetterSent(data.letter);
      window.setTimeout(() => setSendSuccess(false), 2200);
    } catch {
      setError("네트워크 오류가 발생했습니다.");
      setSending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sketch-box sm:max-w-lg max-h-[88vh] overflow-y-auto bg-[#fbfaf7] text-zinc-900">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-bold text-zinc-900">
            <Mail className="h-4 w-4" />
            <span>비밀 화원 우체통</span>
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="write" className="w-full">
          <TabsList className="grid w-full grid-cols-3 border border-zinc-900 bg-white">
            <TabsTrigger
              value="write"
              className="data-[state=active]:bg-zinc-900 data-[state=active]:text-white text-xs"
            >
              미래 편지 쓰기
            </TabsTrigger>
            <TabsTrigger
              value="inbox"
              className="data-[state=active]:bg-zinc-900 data-[state=active]:text-white text-xs"
            >
              보관함 ({letters.length})
            </TabsTrigger>
            <TabsTrigger
              value="admin"
              onClick={() => void loadSentAdminMessages()}
              className="data-[state=active]:bg-zinc-900 data-[state=active]:text-white text-xs"
            >
              관리자에게 편지 쓰기
            </TabsTrigger>
          </TabsList>

          {/* 미래 편지 쓰기 */}
          <TabsContent value="write" className="mt-4 space-y-3">
            {isGuest && (
              <div className="rounded-xl border border-zinc-900 bg-white px-3 py-2 text-xs text-zinc-700">
                게스트 모드에서는 편지를 서버에 영구 저장할 수 없습니다. Google
                로그인 후 미래의 나에게 편지를 보내보세요.
              </div>
            )}

            <form onSubmit={handleSend} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="deliver-on" className="text-xs font-medium">
                    도착 날짜
                  </Label>
                  <Input
                    id="deliver-on"
                    type="date"
                    min={localToday}
                    value={deliverOn}
                    onChange={(e) => setDeliverOn(e.target.value)}
                    required
                    className="border-zinc-900 bg-white text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="letter-title" className="text-xs font-medium">
                    제목 (선택)
                  </Label>
                  <Input
                    id="letter-title"
                    type="text"
                    placeholder="미래의 나에게"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={60}
                    className="border-zinc-900 bg-white text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="letter-body" className="text-xs font-medium">
                  편지 내용
                </Label>
                <div
                  className="relative rounded-xl border border-zinc-900 bg-[#fbfaf7] p-4 bg-cover bg-center"
                  style={{
                    backgroundImage: `linear-gradient(rgba(251, 250, 247, 0.86), rgba(251, 250, 247, 0.86)), url('/writing%20pad.png')`,
                  }}
                >
                  <textarea
                    id="letter-body"
                    rows={6}
                    placeholder="미래의 나에게 전하고 싶은 마음을 적어보세요..."
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    required
                    className="w-full resize-none bg-transparent text-sm leading-6 text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                  />
                </div>
              </div>

              {error && <p className="text-xs text-red-600">{error}</p>}

              {sendSuccess && (
                <div className="flex items-center gap-1.5 rounded-xl border border-zinc-900 bg-white px-3 py-2 text-xs font-medium text-zinc-900">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>편지를 봉인해 우체통에 넣었어요!</span>
                </div>
              )}

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={sending || isGuest}
                  className="bg-zinc-900 text-white hover:bg-zinc-800 rounded-full text-xs"
                >
                  <Send className="h-3.5 w-3.5 mr-1.5" />
                  {sending ? "봉인 중..." : "봉인해서 보내기"}
                </Button>
              </div>
            </form>
          </TabsContent>

          {/* 보관함 */}
          <TabsContent value="inbox" className="mt-4 space-y-4">
            {selectedOpenedLetter ? (
              <div className="space-y-3">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSelectedOpenedLetter(null)}
                  className="border-zinc-900 text-xs rounded-full"
                >
                  ← 목록으로
                </Button>
                <div
                  className="boil-frame rounded-xl bg-[#fbfaf7] p-5 space-y-3 bg-cover bg-center"
                  style={{
                    backgroundImage: `linear-gradient(rgba(251, 250, 247, 0.88), rgba(251, 250, 247, 0.88)), url('/writing%20pad.png')`,
                  }}
                >
                  <div className="flex items-center justify-between text-[11px] text-zinc-500">
                    <span>도착일: {selectedOpenedLetter.deliver_on}</span>
                    <span>
                      작성일:{" "}
                      {new Date(
                        selectedOpenedLetter.created_at
                      ).toLocaleDateString("ko-KR")}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-zinc-900">
                    {selectedOpenedLetter.title || "미래의 나에게"}
                  </h4>
                  <p className="whitespace-pre-wrap text-sm leading-7 text-zinc-800">
                    {selectedOpenedLetter.body}
                  </p>
                </div>
              </div>
            ) : (
              <>
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-zinc-700 flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5" />
                    <span>도착 대기 중 ({pendingLetters.length})</span>
                  </h4>
                  {pendingLetters.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-2">
                      도착 대기 중인 편지가 없습니다.
                    </p>
                  ) : (
                    pendingLetters.map((l) => (
                      <div
                        key={l.id}
                        className="sketch-box-soft bg-white p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-zinc-900 truncate">
                            {l.title || "미래의 나에게"}
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            발송일{" "}
                            {new Date(l.created_at).toLocaleDateString("ko-KR")}{" "}
                            · 도착일 {l.deliver_on}
                          </div>
                          <div className="text-[11px] text-zinc-400 mt-0.5">
                            🔒 도착일까지 비밀로 봉인되어 있어요
                          </div>
                        </div>
                        <span className="shrink-0 rounded-full border border-zinc-900 bg-[#fbfaf7] px-2.5 py-0.5 text-[11px] font-semibold text-zinc-900">
                          {getDdayLabel(l.deliver_on, localToday)}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-2 pt-2 border-t border-dashed border-zinc-300">
                  <h4 className="text-xs font-bold text-zinc-700 flex items-center gap-1.5">
                    <MailOpen className="h-3.5 w-3.5" />
                    <span>읽은 편지 ({openedLetters.length})</span>
                  </h4>
                  {openedLetters.length === 0 ? (
                    <p className="text-xs text-zinc-500 py-2">
                      아직 열어본 편지가 없습니다.
                    </p>
                  ) : (
                    openedLetters.map((l) => (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => setSelectedOpenedLetter(l)}
                        className="w-full text-left sketch-box-soft bg-white p-3 hover:bg-zinc-50 transition cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-zinc-900 truncate">
                            {l.title || "미래의 나에게"}
                          </div>
                          <div className="text-[11px] text-zinc-500">
                            도착일 {l.deliver_on}
                          </div>
                        </div>
                        <span className="text-[11px] font-medium text-zinc-600">
                          다시 읽기 →
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </>
            )}
          </TabsContent>

          {/* 관리자에게 보내기 */}
          <TabsContent value="admin" className="mt-4 space-y-3">
            <form onSubmit={handleSendToAdmin} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="admin-category" className="text-xs font-medium">
                    분류
                  </Label>
                  <select
                    id="admin-category"
                    value={adminCategory}
                    onChange={(e) =>
                      setAdminCategory(
                        e.target.value as "문의" | "건의" | "버그 제보" | "기타"
                      )
                    }
                    className="h-9 w-full rounded-md border border-zinc-900 bg-white px-2.5 text-xs text-zinc-900"
                  >
                    <option value="문의">문의</option>
                    <option value="건의">건의</option>
                    <option value="버그 제보">버그 제보</option>
                    <option value="기타">기타</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="admin-title" className="text-xs font-medium">
                    제목 (선택)
                  </Label>
                  <Input
                    id="admin-title"
                    type="text"
                    placeholder="한 줄 요약"
                    value={adminTitle}
                    onChange={(e) => setAdminTitle(e.target.value)}
                    maxLength={60}
                    className="border-zinc-900 bg-white text-xs"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="admin-body" className="text-xs font-medium">
                  내용
                </Label>
                <div
                  className="relative rounded-xl border border-zinc-900 bg-[#fbfaf7] p-4 bg-cover bg-center"
                  style={{
                    backgroundImage: `linear-gradient(rgba(251, 250, 247, 0.86), rgba(251, 250, 247, 0.86)), url('/writing%20pad.png')`,
                  }}
                >
                  <textarea
                    id="admin-body"
                    rows={5}
                    placeholder="관리자에게 전하고 싶은 문의, 건의, 응원을 적어주세요..."
                    value={adminBody}
                    onChange={(e) => setAdminBody(e.target.value)}
                    required
                    className="w-full resize-none bg-transparent text-sm leading-6 text-zinc-900 placeholder:text-zinc-400 focus:outline-none"
                  />
                </div>
              </div>

              {adminError && <p className="text-xs text-red-600">{adminError}</p>}

              {adminSuccess && (
                <div className="flex items-center gap-1.5 rounded-xl border border-zinc-900 bg-white px-3 py-2 text-xs font-medium text-zinc-900">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>관리자 우체통에 편지를 넣었어요</span>
                </div>
              )}

              <div className="flex justify-end">
                <Button
                  type="submit"
                  disabled={adminSending}
                  className="bg-zinc-900 text-white hover:bg-zinc-800 rounded-full text-xs"
                >
                  <Send className="h-3.5 w-3.5 mr-1.5" />
                  {adminSending ? "전송 중..." : "관리자에게 보내기"}
                </Button>
              </div>
            </form>

            {!isGuest && sentAdminMessages.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-dashed border-zinc-300">
                <h4 className="text-xs font-bold text-zinc-700">
                  보낸 편지 ({sentAdminMessages.length})
                </h4>
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {sentAdminMessages.map((m) => (
                    <div
                      key={m.id}
                      className="sketch-box-soft bg-white p-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-zinc-900 truncate">
                          [{m.category}] {m.title || "(제목 없음)"}
                        </div>
                        <div className="text-[11px] text-zinc-500 truncate">
                          {m.body}
                        </div>
                      </div>
                      <span className="shrink-0 rounded-full border border-zinc-900 bg-[#fbfaf7] px-2 py-0.5 text-[10px] font-medium text-zinc-900">
                        {m.status === "read" ? "확인됨" : "전달됨"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
