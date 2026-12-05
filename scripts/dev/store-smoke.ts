// Local smoke test: runs rescheduleGroup through SupabaseStore on the local DB. Reseed afterwards.
import { SupabaseStore } from "../../lib/tools/supabaseStore";
import { rescheduleGroup } from "../../lib/tools/reschedule";
import { activityById } from "../../lib/data/seed";

async function main() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL?.includes("127.0.0.1")) throw new Error("Local DB only.");
  const store = new SupabaseStore();
  const activity = activityById("rafting_9km")!;
  const slot = (await store.slotsForActivity(activity.id)).find((s) => s.starts_at === "2026-12-05T15:00:00+05:30");
  if (!slot) throw new Error("demo slot missing");
  const { ticket, moves } = await rescheduleGroup(store, { activity, slot_id: slot.id, reason: "smoke test", actor: "operator" });
  console.log(ticket?.type, ticket?.status, moves.map((m) => `${m.group.seats}->${m.to?.date} ${m.to?.time}`).join(", "));
}
main().catch((e) => { console.error(e.message); process.exit(1); });
