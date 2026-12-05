"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { ensureCustomerForProfile, linkGuestToProfile } from "@/lib/guest";
import { operators } from "@/lib/landing/data";
import { safeNext } from "@/lib/safe-next";
import { createClient } from "@/lib/supabase/server";

const operatorIds = operators.map((o) => o.id) as [string, ...string[]];

const ChooseRole = z.discriminatedUnion("role", [
  z.object({ role: z.literal("customer"), next: z.string().optional() }),
  z.object({ role: z.literal("agency"), next: z.string().optional() }),
  z.object({ role: z.literal("operator"), operatorId: z.enum(operatorIds), next: z.string().optional() }),
]);

/** Sign-up role picker: customer, travel agency or operator. Each opens its own desk. */
export async function chooseRole(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/welcome");

  const parsed = ChooseRole.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/welcome?error=pick");
  const input = parsed.data;

  const supabase = await createClient();
  if (input.role === "operator") {
    // TODO(prod): operator claim and verification. Dev shortcut: any signed-in user can pick a seeded operator.
    const { error } = await supabase
      .from("profiles")
      .update({ role: "operator", operator_id: input.operatorId })
      .eq("id", user.id);
    if (error) redirect("/welcome?error=save");
    const next = safeNext(input.next, "/operator");
    redirect(next.startsWith("/operator") ? next : "/operator");
  }

  const { error } = await supabase.from("profiles").update({ role: input.role }).eq("id", user.id);
  if (error) redirect("/welcome?error=save");
  await ensureCustomerForProfile(user.id, user.displayName);
  await linkGuestToProfile(user.id);
  const home = input.role === "agency" ? "/agency" : "/customer";
  const next = safeNext(input.next, home);
  redirect(next.startsWith("/operator") || next === "/chat" || next.startsWith("/agency") || next === "/customer" ? home : next);
}

const SwitchView = z.object({ view: z.enum(["operator", "customer"]) });

/**
 * Demo switch (brief 7.2): flips between the operator and customer views.
 * Signed-in users have their role changed; guests are sent to sign in or to the chat.
 */
export async function switchView(formData: FormData) {
  const parsed = SwitchView.safeParse(Object.fromEntries(formData));
  if (!parsed.success) redirect("/");
  const { view } = parsed.data;
  const user = await getCurrentUser();

  if (!user) redirect(view === "operator" ? "/login?next=/operator" : "/chat");

  const supabase = await createClient();
  if (view === "operator") {
    if (!user.operatorId) redirect("/welcome?next=/operator");
    await supabase.from("profiles").update({ role: "operator" }).eq("id", user.id);
    redirect("/operator");
  }
  await supabase.from("profiles").update({ role: "customer" }).eq("id", user.id);
  await ensureCustomerForProfile(user.id, user.displayName);
  redirect("/customer");
}
