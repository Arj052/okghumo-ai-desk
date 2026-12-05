import type { Metadata } from "next";
import { AppHeader } from "@/components/app/AppHeader";
import { ComingSoon } from "@/components/ComingSoon";

export const metadata: Metadata = { title: "Operator dashboard — OkGhumo AI Desk" };

export default function OperatorPage() {
  return (
    <>
      <AppHeader />
      <ComingSoon label="Operator dashboard" title="While you were away" milestone="milestone 6" />
    </>
  );
}
