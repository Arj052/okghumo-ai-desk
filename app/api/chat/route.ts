import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { z } from "zod";
import { modelFor } from "@/lib/ai/adapters";
import { runTurn } from "@/lib/ai/pipeline";
import { currentCustomerId } from "@/lib/chat/customer";
import { activities, DEMO_TODAY, seedData } from "@/lib/data/seed";
import { routeOperator } from "@/lib/ai/route";
import { createAdminClient } from "@/lib/supabase/admin";
import { SupabaseStore } from "@/lib/tools/supabaseStore";

/** One customer turn (brief 7.4). Guests and signed-in customers; every query scoped by customer. */

const Body = z.object({
  operator_id: z.string().refine((id) => seedData.operators.some((o) => o.id === id), "Unknown operator"),
  text: z.string().trim().min(1).max(2000),
  channel: z.enum(["text", "voice"]),
  conversation_id: z.string().uuid().nullable().optional(),
});

const MAX_BODY_BYTES = 16 * 1024;

export async function POST(request: Request) {
  const limited = await rateLimit(request, "chat");
  if (limited) return limited;
  // Sign-in is required everywhere now (no guest chat).
  if (!(await getCurrentUser().catch(() => null))) return NextResponse.json({ error: "sign_in" }, { status: 401 });
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return NextResponse.json({ error: "too_large" }, { status: 413 });
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  // India-wide: send the turn to the operator whose activities or places the message names.
  const input = { ...parsed.data, operator_id: routeOperator(parsed.data.text, parsed.data.operator_id, activities) };

  try {
    const customerId = await currentCustomerId(true);
    if (!customerId) return NextResponse.json({ error: "no_customer" }, { status: 401 });
    const db = createAdminClient();

    // Reuse the conversation only if it belongs to this customer and operator.
    let conversationId: string | null = null;
    if (input.conversation_id) {
      const { data } = await db.from("conversations").select("id").eq("id", input.conversation_id).eq("customer_id", customerId).eq("operator_id", input.operator_id).maybeSingle();
      conversationId = data?.id ?? null;
    }
    if (!conversationId) {
      const { data, error } = await db.from("conversations").insert({ customer_id: customerId, operator_id: input.operator_id, channel: input.channel }).select("id").single();
      if (error || !data) throw new Error("conversation");
      conversationId = data.id as string;
    }

    const result = await runTurn(
      {
        store: new SupabaseStore(db),
        // Provider errors carry the status and the provider's own message, never the key.
        model: modelFor(input.channel, (err) => console.warn("[chat] provider failed", err instanceof Error ? err.message : "unknown")),
        activities,
        today: DEMO_TODAY,
        log: (event, data) => console.info(`[chat] ${event}`, data),
      },
      { conversation_id: conversationId, text: input.text, channel: input.channel },
    );

    return NextResponse.json({
      conversation_id: conversationId,
      operator_id: input.operator_id,
      reply: result.reply,
      language: result.language,
      show_chips: result.showChips,
      ticket: result.ticket ? { type: result.ticket.type, status: result.ticket.status } : null,
      card: result.card ?? null,
    });
  } catch (err) {
    console.error("[chat] turn failed", err instanceof Error ? err.message : "unknown");
    return NextResponse.json({ error: "server" }, { status: 500 });
  }
}
