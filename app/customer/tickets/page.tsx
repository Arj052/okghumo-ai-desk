import type { Metadata } from "next";
import { AppHeader } from "@/components/app/AppHeader";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata: Metadata = { title: "My requests — OkGhumo AI Desk" };

export default function CustomerTicketsPage() {
  return (
    <>
      <AppHeader />
      <ComingSoon label="My requests" title="Your requests" milestone="milestone 5" />
    </>
  );
}
