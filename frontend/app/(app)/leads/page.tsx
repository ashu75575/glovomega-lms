import { Suspense } from "react";
import { LeadsClient } from "./leads-client";

export const instant = false;

export default function LeadsPage() {
  return (
    <Suspense>
      <LeadsClient />
    </Suspense>
  );
}
