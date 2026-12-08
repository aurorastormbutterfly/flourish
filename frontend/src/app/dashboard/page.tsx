import type { Metadata } from "next";

import { DashboardShell } from "@/components/DashboardShell";

export const metadata: Metadata = {
  title: "Dashboard | Flourish",
};

export default function DashboardRoutePage() {
  return <DashboardShell activeView="dashboard" />;
}
