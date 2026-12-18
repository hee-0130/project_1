/**
 * 메모 내 한국어 금액 패턴 파싱 유틸리티
 * 예: "12,000원" -> 12000, "5천원" -> 5000, "3만원" -> 30000, "2.5만원" -> 25000
 */
export function parseAmountFromNote(note: string): number | null {
  if (!note) return null;

  const manMatch = note.match(/(\d+(?:\.\d+)?)\s*만\s*원?/);
  if (manMatch) {
    const num = Number(manMatch[1]) * 10000;
    if (Number.isFinite(num) && num > 0) return Math.round(num);
  }

  const cheonMatch = note.match(/(\d+(?:\.\d+)?)\s*천\s*원?/);
  if (cheonMatch) {
    const num = Number(cheonMatch[1]) * 1000;
    if (Number.isFinite(num) && num > 0) return Math.round(num);
  }

  const wonMatch = note.match(/(\d{1,3}(?:,\d{3})+|\d+)\s*원/);
  if (!wonMatch) return null;
  const num = Number(wonMatch[1].replace(/,/g, ""));
  return Number.isFinite(num) && num > 0 ? Math.round(num) : null;
}
