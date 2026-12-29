import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getIntegrationStatus } from "@/lib/env";
import { AppShell } from "@/components/app-shell";

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const integrations = getIntegrationStatus();
  const isDemoMode = !integrations.meta.configured || !integrations.ai.configured;

  return (
    <AppShell
      session={{
        name: session.name,
        email: session.email,
        businessName: session.businessName,
        role: session.role,
        demoMode: isDemoMode,
      }}
    >
      {children}
    </AppShell>
  );
}
