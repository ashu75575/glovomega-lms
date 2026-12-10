"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  RefreshCw,
  Users,
} from "lucide-react";
import {
  fetchDashboardSummary,
  type DashboardSummary,
} from "@/lib/followups-api";
import {
  DEFAULT_BUSINESS_TIMEZONE,
  formatDateTimeInZone,
} from "@/lib/datetime";
import {
  CommunicationMethodBadge,
  type LeadStatus,
} from "@/components/shared/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";

const STATUS_BAR_SEGMENTS: Array<{
  status: LeadStatus;
  label: string;
  colorClass: string;
}> = [
  { status: "NEW", label: "New", colorClass: "bg-blue-500" },
  { status: "CONTACTED", label: "Contacted", colorClass: "bg-slate-400" },
  { status: "INTERESTED", label: "Interested", colorClass: "bg-amber-500" },
  { status: "FOLLOW_UP", label: "Follow-up", colorClass: "bg-violet-500" },
  { status: "CONVERTED", label: "Converted", colorClass: "bg-emerald-600" },
  { status: "LOST", label: "Lost", colorClass: "bg-rose-500" },
];

export function DashboardClient() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  useEffect(() => {
    let active = true;
    fetchDashboardSummary("30d")
      .then((summary) => {
        if (!active) return;
        setData(summary);
        setErrorMessage(null);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof Error ? err.message : "Unable to load dashboard."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshNonce]);

  const handleRefresh = useCallback(() => {
    setLoading(true);
    setErrorMessage(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  const tz = data?.timezone || DEFAULT_BUSINESS_TIMEZONE;

  return (
    <div className="flex flex-col gap-6">
      {/* Page heading & quick operational navigation */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-foreground">
            Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Current pipeline state and follow-up queue ({tz})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={loading}
          >
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>

          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/leads" />}
          >
            <Users data-icon="inline-start" />
            Leads
          </Button>

          <Button
            variant="outline"
            size="sm"
            nativeButton={false}
            render={<Link href="/reports" />}
          >
            <BarChart3 data-icon="inline-start" />
            Reports
          </Button>

          <Button
            size="sm"
            nativeButton={false}
            render={<Link href="/follow-ups" />}
          >
            <CalendarClock data-icon="inline-start" />
            Follow-ups
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col gap-6">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
            {Array.from({ length: 7 }).map((_, idx) => (
              <Skeleton key={idx} className="h-24 w-full rounded-lg" />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-6 lg:col-span-7">
              <Skeleton className="h-56 w-full rounded-lg" />
              <Skeleton className="h-64 w-full rounded-lg" />
            </div>
            <div className="flex flex-col gap-6 lg:col-span-5">
              <Skeleton className="h-80 w-full rounded-lg" />
            </div>
          </div>
        </div>
      ) : errorMessage || !data ? (
        <div className="flex flex-col gap-3">
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>
              {errorMessage || "Dashboard data unavailable."}
            </AlertDescription>
          </Alert>
          <div>
            <Button variant="outline" size="sm" onClick={handleRefresh}>
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-6">
          {/* Seven Authoritative Operational Metrics */}
          <section aria-label="Operational metrics">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
              <Link
                href="/leads"
                className="group flex flex-col justify-between rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="text-xs text-muted-foreground">Total leads</span>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.totalActive}
                </p>
                <span className="mt-1 text-[11px] text-muted-foreground">
                  {data.lifetime.totalArchived} archived
                </span>
              </Link>

              <Link
                href="/leads?status=NEW"
                className="group flex flex-col justify-between rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="text-xs text-muted-foreground">New leads</span>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.byStatus.NEW}
                </p>
                <span className="mt-1 text-[11px] text-muted-foreground">
                  Awaiting contact
                </span>
              </Link>

              <Link
                href="/leads?status=INTERESTED"
                className="group flex flex-col justify-between rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="text-xs text-muted-foreground">
                  Interested leads
                </span>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.byStatus.INTERESTED}
                </p>
                <span className="mt-1 text-[11px] text-muted-foreground">
                  Active prospects
                </span>
              </Link>

              <Link
                href="/follow-ups?view=all"
                className="group flex flex-col justify-between rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-center justify-between gap-1 text-xs text-muted-foreground">
                  <span>Pending follow-ups</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.followUps.pending}
                </p>
                <span className="mt-1 text-[11px] text-muted-foreground">
                  {data.followUps.overdue} overdue · {data.followUps.dueToday} today
                </span>
              </Link>

              <Link
                href="/leads?status=CONVERTED"
                className="group flex flex-col justify-between rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="text-xs text-muted-foreground">
                  Converted leads
                </span>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.byStatus.CONVERTED}
                </p>
                <span className="mt-1 text-[11px] text-muted-foreground">
                  Admitted students
                </span>
              </Link>

              <Link
                href="/leads?status=LOST"
                className="group flex flex-col justify-between rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="text-xs text-muted-foreground">Lost leads</span>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.byStatus.LOST}
                </p>
                <span className="mt-1 text-[11px] text-muted-foreground">
                  Closed enquiries
                </span>
              </Link>

              <Link
                href="/follow-ups?view=upcoming"
                className="group col-span-2 flex flex-col justify-between rounded-lg border border-border bg-card p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:col-span-1"
              >
                <span className="text-xs text-muted-foreground">
                  Upcoming follow-ups
                </span>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.followUps.upcoming}
                </p>
                <span className="mt-1 text-[11px] text-muted-foreground">
                  Scheduled after today
                </span>
              </Link>
            </div>
          </section>

          {/* Operational Workspace Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column: Pipeline Stage Distribution & Recent Activity */}
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base font-medium">
                    Pipeline status
                  </CardTitle>
                  <CardDescription>
                    Current distribution across {data.lifetime.totalActive} active
                    leads
                  </CardDescription>
                  <CardAction>
                    <Button
                      variant="ghost"
                      size="sm"
                      nativeButton={false}
                      render={<Link href="/leads" />}
                    >
                      View leads
                      <ArrowRight data-icon="inline-end" />
                    </Button>
                  </CardAction>
                </CardHeader>

                <CardContent className="flex flex-col gap-5">
                  {data.lifetime.totalActive === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      Add leads to view pipeline status distribution.
                    </p>
                  ) : (
                    <>
                      <div
                        className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
                        role="img"
                        aria-label="Active leads distribution by status"
                      >
                        {STATUS_BAR_SEGMENTS.map((seg) => {
                          const count = data.lifetime.byStatus[seg.status] ?? 0;
                          if (count === 0) return null;
                          const pct =
                            (count / data.lifetime.totalActive) * 100;
                          return (
                            <div
                              key={seg.status}
                              style={{ width: `${pct}%` }}
                              className={seg.colorClass}
                              title={`${seg.label}: ${count}`}
                            />
                          );
                        })}
                      </div>

                      <div className="grid grid-cols-2 gap-x-6 gap-y-1 sm:grid-cols-3">
                        {STATUS_BAR_SEGMENTS.map((seg) => {
                          const count = data.lifetime.byStatus[seg.status] ?? 0;
                          const pct =
                            data.lifetime.totalActive > 0
                              ? Math.round(
                                  (count / data.lifetime.totalActive) * 100
                                )
                              : 0;
                          return (
                            <Link
                              key={seg.status}
                              href={`/leads?status=${seg.status}`}
                              className="group -mx-2 flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent/40"
                            >
                              <span className="flex min-w-0 items-center gap-2 text-muted-foreground group-hover:text-foreground">
                                <span
                                  className={cn(
                                    "size-2 shrink-0 rounded-full",
                                    seg.colorClass
                                  )}
                                />
                                <span className="truncate">{seg.label}</span>
                              </span>
                              <span className="shrink-0 font-mono text-xs tabular-nums text-foreground">
                                {count}
                                <span className="ml-1 text-muted-foreground">
                                  ({pct}%)
                                </span>
                              </span>
                            </Link>
                          );
                        })}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base font-medium">
                    Recent activity
                  </CardTitle>
                  <CardDescription>
                    Latest lead updates and follow-up actions
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  {data.recentActivities.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No activity recorded yet.
                    </p>
                  ) : (
                    <div className="flex flex-col divide-y divide-border">
                      {data.recentActivities.map((act) => (
                        <Link
                          key={act.id}
                          href={`/leads/${act.leadId}`}
                          className="group -mx-2 flex items-start justify-between gap-3 rounded-md px-2 py-2.5 text-sm transition-colors first:pt-0 last:pb-0 hover:bg-accent/40"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground group-hover:underline">
                              {act.leadName}
                            </p>
                            <p className="truncate text-xs text-muted-foreground">
                              {act.description}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-[11px] tabular-nums text-muted-foreground">
                            {formatDateTimeInZone(act.createdAt, tz)}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right Column: Compact Follow-up Queue */}
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base font-medium">
                    Follow-up queue
                  </CardTitle>
                  <CardDescription>
                    Overdue, due-today, and upcoming callbacks
                  </CardDescription>
                  <CardAction>
                    <Button
                      variant="ghost"
                      size="sm"
                      nativeButton={false}
                      render={<Link href="/follow-ups?view=overdue" />}
                    >
                      View all
                      <ArrowRight data-icon="inline-end" />
                    </Button>
                  </CardAction>
                </CardHeader>

                <CardContent className="flex flex-col gap-4">
                  <div className="grid grid-cols-3 divide-x divide-border overflow-hidden rounded-md border border-border bg-muted/30">
                    <Link
                      href="/follow-ups?view=overdue"
                      className="flex flex-col gap-0.5 px-3 py-2 transition-colors hover:bg-accent/50"
                    >
                      <span className="text-[11px] text-muted-foreground">
                        Overdue
                      </span>
                      <span
                        className={cn(
                          "font-mono text-base font-semibold tabular-nums",
                          data.followUps.overdue > 0
                            ? "text-status-danger-fg"
                            : "text-foreground"
                        )}
                      >
                        {data.followUps.overdue}
                      </span>
                    </Link>

                    <Link
                      href="/follow-ups?view=today"
                      className="flex flex-col gap-0.5 px-3 py-2 transition-colors hover:bg-accent/50"
                    >
                      <span className="text-[11px] text-muted-foreground">
                        Due today
                      </span>
                      <span
                        className={cn(
                          "font-mono text-base font-semibold tabular-nums",
                          data.followUps.dueToday > 0
                            ? "text-status-warning-fg"
                            : "text-foreground"
                        )}
                      >
                        {data.followUps.dueToday}
                      </span>
                    </Link>

                    <Link
                      href="/follow-ups?view=upcoming"
                      className="flex flex-col gap-0.5 px-3 py-2 transition-colors hover:bg-accent/50"
                    >
                      <span className="text-[11px] text-muted-foreground">
                        Upcoming
                      </span>
                      <span className="font-mono text-base font-semibold tabular-nums text-foreground">
                        {data.followUps.upcoming}
                      </span>
                    </Link>
                  </div>

                  {data.followUps.attentionQueue.length === 0 ? (
                    <Empty className="border border-border py-6">
                      <EmptyHeader>
                        <EmptyMedia variant="icon">
                          <CheckCircle2 />
                        </EmptyMedia>
                        <EmptyTitle>All caught up</EmptyTitle>
                        <EmptyDescription>
                          No overdue or due-today follow-ups pending.
                        </EmptyDescription>
                      </EmptyHeader>
                    </Empty>
                  ) : (
                    <div className="flex flex-col divide-y divide-border">
                      {data.followUps.attentionQueue.map((item) => (
                        <Link
                          key={item.id}
                          href={`/leads/${item.leadId}`}
                          className="group -mx-2 flex items-start justify-between gap-3 rounded-md px-2 py-2.5 transition-colors first:pt-1 last:pb-1 hover:bg-accent/40"
                        >
                          <div className="flex min-w-0 flex-col gap-1">
                            <span className="truncate text-sm font-medium text-foreground group-hover:underline">
                              {item.leadName}
                            </span>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                              <CommunicationMethodBadge
                                method={item.communicationMethod}
                              />
                              {item.courseName && (
                                <span className="truncate">
                                  {item.courseName}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 flex-col items-end gap-1">
                            {item.isOverdue ? (
                              <Badge variant="destructive">Overdue</Badge>
                            ) : (
                              <Badge
                                variant="outline"
                                className="border-status-warning-border bg-status-warning-bg text-status-warning-fg"
                              >
                                Today
                              </Badge>
                            )}
                            <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
                              {formatDateTimeInZone(item.scheduledAt, tz)}
                            </span>
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                    <span className="font-mono tabular-nums">
                      {data.followUps.completed} completed total
                    </span>
                    <Link
                      href="/follow-ups?view=upcoming"
                      className="font-medium text-foreground transition-colors hover:text-primary"
                    >
                      Upcoming ({data.followUps.upcoming}) →
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
