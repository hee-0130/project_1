import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { recalculateLinkedTarget } from "@/lib/garden/recalculate";

const createLedgerSchema = z.object({
  flow_type: z.enum(["income", "expense"]),
  category: z.enum(["goal", "hobby", "living", "etc", "saving"]),
  linked_type: z
    .enum(["none", "life_goal", "sub_goal", "hobby_flower"])
    .optional()
    .default("none"),
  linked_id: z.string().uuid().nullable().optional(),
  amount: z.number().int().min(1),
  memo: z.string().max(300).optional().default(""),
  spent_at: z.string().optional(),
});

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const month = searchParams.get("month");
    const flowType = searchParams.get("flow_type");
    const category = searchParams.get("category");

    let query = supabase
      .from("ledgers")
      .select("*")
      .eq("user_id", user.id)
      .order("spent_at", { ascending: false })
      .order("created_at", { ascending: false });

    if (flowType && flowType !== "all") {
      query = query.eq("flow_type", flowType);
    }
    if (category && category !== "all") {
      query = query.eq("category", category);
    }
    if (month) {
      query = query.gte("spent_at", `${month}-01`).lte("spent_at", `${month}-31`);
    }

    const { data, error } = await query;
    if (error) {
      return NextResponse.json({ error: "가계부 조회 실패" }, { status: 500 });
    }

    const rows = data ?? [];
    const totalIncome = rows
      .filter((r) => r.flow_type === "income")
      .reduce((s, r) => s + r.amount, 0);
    const totalExpense = rows
      .filter((r) => r.flow_type === "expense")
      .reduce((s, r) => s + r.amount, 0);
    const autoCount = rows.filter((r) => r.source === "activity_auto").length;

    return NextResponse.json({
      ledgers: rows,
      summary: {
        totalIncome,
        totalExpense,
        netAmount: totalIncome - totalExpense,
        autoCount,
      },
    });
  } catch {
    return NextResponse.json({ error: "서버 오류" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "인증이 필요합니다." }, { status: 401 });
    }

    const body = await request.json();
    const parsed = createLedgerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요." },
        { status: 400 }
      );
    }

    const { flow_type, category, linked_type, linked_id, amount, memo, spent_at } =
      parsed.data;

    const { data, error } = await supabase
      .from("ledgers")
      .insert({
        user_id: user.id,
        flow_type,
        category,
        linked_type,
        linked_id: linked_type === "none" ? null : linked_id ?? null,
        source: "manual",
        amount,
        memo: memo.trim(),
        spent_at: spent_at || new Date().toISOString().slice(0, 10),
      })
      .select("*")
      .single();

    if (error) {
      return NextResponse.json({ error: "가계부 등록 실패" }, { status: 500 });
    }

    await recalculateLinkedTarget(
      supabase,
      user.id,
      data.linked_type,
      data.linked_id
    );

    return NextResponse.json({ ledger: data });
  } catch {
    return NextResponse.json({ error: "서버 오류" }, { status: 500 });
  }
}
