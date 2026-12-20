import type { Metadata } from "next";
import {
  isAdminConfigured,
  isAdminKeyRequired,
  isProductionEnvironment,
} from "@/lib/auth/admin";
import { OutreachDashboard } from "@/components/admin/OutreachDashboard";

export const metadata: Metadata = {
  title: "Installer Outreach Console",
  description:
    "Queue staggered 24-hour installer claim outreach emails and track every message sent.",
  robots: {
    index: false,
    follow: false,
  },
};

export const dynamic = "force-dynamic";

export default function AdminOutreachPage() {
  const notConfigured = isProductionEnvironment() && !isAdminConfigured();
  return (
    <OutreachDashboard
      keyRequired={isAdminKeyRequired()}
      notConfigured={notConfigured}
    />
  );
}
