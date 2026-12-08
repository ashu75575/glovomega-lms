"use client";

import Link from "next/link";
import { ArrowRight, CalendarClock, Users } from "lucide-react";
import { useOperatorSession } from "@/components/auth/operator-session-provider";
import { PageHeader } from "@/components/shared/page-header";
import { BackendStatus } from "@/components/backend-status";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function DashboardClient() {
  const { operator } = useOperatorSession();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description="Operational overview for admissions and scheduled follow-ups. Analytics aggregation is not connected yet."
        actions={
          <Button nativeButton={false} render={<Link href="/follow-ups" />}>
            <CalendarClock data-icon="inline-start" />
            Open follow-ups
          </Button>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col gap-4 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">
                Today&apos;s attention queue
              </CardTitle>
              <CardDescription>
                Overdue and due-today student callbacks take priority during
                daily operations.
              </CardDescription>
              <CardAction>
                <Button
                  variant="outline"
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/follow-ups" />}
                >
                  View queue
                  <ArrowRight data-icon="inline-end" />
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              <div className="rounded-lg border border-dashed border-border bg-muted/35 p-5">
                <p className="text-sm font-medium text-foreground">
                  Dashboard summary widgets pending
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Live pipeline totals, overdue counters, and trend charts will
                  populate here once the dashboard aggregation module is
                  implemented. Use the Follow-ups workspace to manage today&apos;s
                  and overdue tasks directly.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">
                Enquiry pipeline overview
              </CardTitle>
              <CardDescription>
                Lead volume, conversion summaries, and source breakdown
                placeholder.
              </CardDescription>
              <CardAction>
                <Button
                  variant="ghost"
                  size="sm"
                  nativeButton={false}
                  render={<Link href="/leads" />}
                >
                  <Users data-icon="inline-start" />
                  Browse leads
                </Button>
              </CardAction>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-border bg-background p-3.5">
                  <p className="text-xs text-muted-foreground">Active leads</p>
                  <p className="mt-1 font-mono text-lg font-medium tabular-nums text-foreground">
                    —
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Awaiting analytics
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-background p-3.5">
                  <p className="text-xs text-muted-foreground">
                    Overdue follow-ups
                  </p>
                  <p className="mt-1 font-mono text-lg font-medium tabular-nums text-foreground">
                    —
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    See Follow-ups view
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-background p-3.5">
                  <p className="text-xs text-muted-foreground">
                    Period admissions
                  </p>
                  <p className="mt-1 font-mono text-lg font-medium tabular-nums text-foreground">
                    —
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Awaiting analytics
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-col gap-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">
                Operator session
              </CardTitle>
              <CardDescription>
                Single-operator authenticated workspace.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 text-sm">
              <div className="flex items-center justify-between border-b border-border py-1.5">
                <span className="text-muted-foreground">Operator</span>
                <span className="font-medium text-foreground">
                  {operator.name}
                </span>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-muted-foreground">Email</span>
                <span className="font-mono text-xs text-foreground">
                  {operator.email}
                </span>
              </div>
            </CardContent>
          </Card>

          <BackendStatus />
        </div>
      </div>
    </div>
  );
}
