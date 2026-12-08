import type { ReactNode } from "react";
import { OperatorSessionProvider } from "@/components/auth/operator-session-provider";
import { AppShell } from "@/components/app-shell/app-shell";

export default function ProtectedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <OperatorSessionProvider>
      <AppShell>{children}</AppShell>
    </OperatorSessionProvider>
  );
}
