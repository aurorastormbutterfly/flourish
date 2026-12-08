import type { Metadata } from "next";

import { DashboardShell } from "@/components/DashboardShell";

export const metadata: Metadata = {
  title: "Check in | Flourish",
};

export default function CheckInRoutePage() {
  return <DashboardShell activeView="checkin" />;
}
