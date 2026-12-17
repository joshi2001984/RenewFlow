"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import AppHeader from "@/components/layout/header";
import AppMainContent from "@/components/layout/maincontent";
import AppNavigation from "@/components/layout/navigation";
import { logoutAccount, switchOrganization } from "@/lib/authApi";

export default function AppShell({ session, children }) {
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [switchingOrg, setSwitchingOrg] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logoutAccount();
      router.push("/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  async function handleSwitchWorkspace(organizationId) {
    if (!organizationId || organizationId === session?.organization?.id) return;
    setSwitchingOrg(true);
    try {
      await switchOrganization(organizationId);
      window.dispatchEvent(new Event("renewflow:workspace-switched"));
      router.push("/dashboard");
      router.refresh();
    } finally {
      setSwitchingOrg(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex">
      <AppNavigation
        session={session}
        unreadCount={unreadCount}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        switchingOrg={switchingOrg}
        onSwitchWorkspace={handleSwitchWorkspace}
        loggingOut={loggingOut}
        onLogout={handleLogout}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <AppHeader
          session={session}
          onOpenMobile={() => setMobileOpen(true)}
          onUnreadCountChange={setUnreadCount}
        />

        <AppMainContent>{children}</AppMainContent>
      </div>
    </div>
  );
}
