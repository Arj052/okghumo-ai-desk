"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { activityById } from "@/lib/data/seed";
import { createAdminClient } from "@/lib/supabase/admin";
import { rescheduleGroup } from "@/lib/tools/reschedule";
import { SupabaseStore } from "@/lib/tools/supabaseStore";

/**
 * Operator actions (brief section 8). Each checks the signed-in operator, scopes every write by
 * their operator_id, and writes a ticket_events row so the customer's view updates too.
 */

export type ActionState = { ok: boolean; message?: string; action?: "callback" | "approve" | "decline" | "done" } | null;

async function requireOperator() {
  const user = await getCurrentUser();
  if (!user || user.role !== "operator" || !user.operatorId) throw new Error("Not an operator.");
  return user.operatorId;
}

const TicketAction = z.object({
  ticket_id: z.string().min(1).max(80),
  action: z.enum(["callback", "approve", "decline", "done"]),
  note: z.string().trim().max(500).optional().default(""),
});

export async function ticketAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const operatorId = await requireOperator();
    const input = TicketAction.parse(Object.fromEntries(formData));
    const db = createAdminClient();
    const { data: ticket } = await db.from("tickets").select("id, status").eq("id", input.ticket_id).eq("operator_id", operatorId).maybeSingle();
    if (!ticket) return { ok: false, message: "Not found" };

    const now = new Date().toISOString();
    if (input.action === "callback") {
      await db.from("tickets").update({ due_note: "Operator will call back", updated_at: now }).eq("id", ticket.id).eq("operator_id", operatorId);
    } else {
      await db.from("tickets").update({ status: "closed", resolved_at: now, updated_at: now }).eq("id", ticket.id).eq("operator_id", operatorId);
      // Seats the AI requested: approve confirms them, decline or done releases them.
      const { data: holds } = await db.from("slot_holds").select("id, slot_id, seats").eq("ticket_id", ticket.id).eq("status", "requested");
      for (const h of holds ?? []) {
        if (input.action === "approve") {
          const { data: slot } = await db.from("slots").select("held, capacity").eq("id", h.slot_id).eq("operator_id", operatorId).maybeSingle();
          if (slot && slot.held + h.seats <= slot.capacity) {
            const held = slot.held + h.seats;
            await db.from("slots").update({ held, status: held >= slot.capacity ? "full" : "open", updated_at: now }).eq("id", h.slot_id);
            await db.from("slot_holds").update({ status: "confirmed", updated_at: now }).eq("id", h.id);
            continue;
          }
        }
        await db.from("slot_holds").update({ status: "released", updated_at: now }).eq("id", h.id);
      }
    }
    await db.from("ticket_events").insert({ ticket_id: ticket.id, actor: "operator", event: input.action, detail: input.note ? { note: input.note } : {} });
    revalidatePath("/operator");
    return { ok: true, action: input.action };
  } catch {
    return { ok: false, message: "error" };
  }
}

const CancelSlot = z.object({ slot_id: z.string().uuid(), reason: z.string().trim().min(1).max(200) });

export async function cancelSlot(_prev: ActionState, formData: FormData): Promise<ActionState> {
  try {
    const operatorId = await requireOperator();
    const input = CancelSlot.parse(Object.fromEntries(formData));
    const db = createAdminClient();
    const { data: slot } = await db.from("slots").select("id, activity_id, status").eq("id", input.slot_id).eq("operator_id", operatorId).maybeSingle();
    if (!slot) return { ok: false, message: "Not found" };
    if (slot.status === "cancelled") {
      // Already cancelled: allowed only to move guests who still hold confirmed seats.
      const { count } = await db.from("slot_holds").select("id", { count: "exact", head: true }).eq("slot_id", slot.id).eq("status", "confirmed");
      if (!count) return { ok: false, message: "Not found" };
    }
    const activity = activityById(slot.activity_id);
    if (!activity) return { ok: false, message: "Not found" };
    const { moves } = await rescheduleGroup(new SupabaseStore(db), { activity, slot_id: slot.id, reason: input.reason, actor: "operator" });
    revalidatePath("/operator");
    const seats = moves.reduce((n, m) => n + m.group.seats, 0);
    return { ok: true, message: `${seats}` };
  } catch {
    return { ok: false, message: "error" };
  }
}

export async function setOperatorLang(formData: FormData) {
  const lang = formData.get("lang") === "hi" ? "hi" : "en";
  (await cookies()).set("okg_op_lang", lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  revalidatePath("/operator");
}
