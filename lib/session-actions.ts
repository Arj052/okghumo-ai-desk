"use server";

import { timingSafeEqual } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { ensureCustomerForProfile, linkGuestToProfile } from "@/lib/guest";
import { operators } from "@/lib/landing/data";
import { config } from "@/lib/config";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const defaultOperatorId = operators[0]?.id ?? "op_ganga";

const Name = z.string().trim().min(2).max(80);
const ChooseRole = z.discriminatedUnion("role", [
  z.object({ name: Name, role: z.literal("customer"), next: z.string().optional() }),
  z.object({ name: Name, role: z.literal("agency"), next: z.string().optional() }),
  z.object({ name: Name, role: z.literal("operator"), companyName: z.string().trim().min(2).max(100), accessCode: z.string().max(100).optional(), next: z.string().optional() }),
]);

/** Sign-up role picker: customer, travel agency or operator. Customers and agencies share /customer; operators use /operator. */
export async function chooseRole(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/welcome");

  const parsed = ChooseRole.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const name = String(formData.get("name") ?? "").trim();
    redirect(`/welcome?error=${name.length < 2 ? "name" : "pick"}`);
  }
  const input = parsed.data;

  // Role, operator_id and display_name are written with the service role: users can no longer
  // update those columns themselves (migration 20261206180000).
  const admin = createAdminClient();
  if (input.role === "operator") {
    // Security: an operator desk shows real customers, so a new operator needs the access code.
    if (!user.operatorId && !operatorCodeOk(input.accessCode)) redirect("/welcome?error=code");
    const { error } = await admin
      .from("profiles")
      .update({
        role: "operator",
        operator_id: defaultOperatorId,
        display_name: `${input.name.replace(/\s*\([^)]*\)/g, "").trim()} (${input.companyName})`,
      })
      .eq("id", user.id);
    if (error) redirect("/welcome?error=save");
    redirect(await hasPassword(user.id) ? "/operator" : "/welcome/password");
  }

  const { error } = await admin.from("profiles").update({ role: input.role, display_name: input.name.replace(/\s*\([^)]*\)/g, "").trim() || input.name }).eq("id", user.id);
  if (error) redirect("/welcome?error=save");
  await ensureCustomerForProfile(user.id, input.name);
  await linkGuestToProfile(user.id);
  redirect(await hasPassword(user.id) ? "/customer" : "/welcome/password");
}

/** Compares with OPERATOR_INVITE_CODE (server-only). No code configured means no new operators. */
// TEMPORARY (team request 2026-12-06): demo operator code 1234 always works. The repo is public,
// so anyone can read this; remove it before real operators sign up.
const DEMO_OPERATOR_CODE = "1234";

function operatorCodeOk(given: string | undefined) {
  if (given?.trim() === DEMO_OPERATOR_CODE) return true;
  const want = process.env.OPERATOR_INVITE_CODE;
  if (!want || !given) return false;
  const a = Buffer.from(given.trim());
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Switching role on an account that already has a password skips the password step. */
async function hasPassword(profileId: string) {
  const { data } = await createAdminClient().from("profiles").select("password_set").eq("id", profileId).maybeSingle();
  return data?.password_set === true;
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

  const supabase = createAdminClient();
  if (view === "operator") {
    if (!user.operatorId) redirect("/welcome?next=/operator");
    await supabase.from("profiles").update({ role: "operator" }).eq("id", user.id);
    redirect("/operator");
  }
  await supabase.from("profiles").update({ role: "customer" }).eq("id", user.id);
  await ensureCustomerForProfile(user.id, user.displayName);
  redirect("/customer");
}

const SetPassword = z
  .object({ password: z.string().min(config.auth.minPasswordLength).max(200), confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"] });

/** Last onboarding step. Supabase Auth stores only a bcrypt hash of the password. */
export async function setPassword(formData: FormData) {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const parsed = SetPassword.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    const short = String(formData.get("password") ?? "").length < config.auth.minPasswordLength;
    redirect(`/welcome/password?error=${short ? "short" : "match"}`);
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) redirect(`/welcome/password?error=${/weak|pwned|leaked/i.test(error.message) ? "weak" : "save"}`);
  await createAdminClient().from("profiles").update({ password_set: true }).eq("id", user.id);
  redirect(user.role === "operator" ? "/operator" : "/customer");
}
