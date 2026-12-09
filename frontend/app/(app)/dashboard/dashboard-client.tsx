"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  RefreshCw,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  XCircle,
} from "lucide-react";
import {
  fetchDashboardSummary,
  type DashboardPeriod,
  type DashboardSummary,
} from "@/lib/followups-api";
import {
  DEFAULT_BUSINESS_TIMEZONE,
  formatDateTimeInZone,
} from "@/lib/datetime";
import { PageHeader } from "@/components/shared/page-header";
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
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

const STATUS_BAR_SEGMENTS: Array<{
  status: LeadStatus;
  label: string;
  colorClass: string;
}> = [
  { status: "NEW", label: "New", colorClass: "bg-sky-500" },
  { status: "CONTACTED", label: "Contacted", colorClass: "bg-indigo-500" },
  { status: "INTERESTED", label: "Interested", colorClass: "bg-amber-500" },
  { status: "FOLLOW_UP", label: "Follow-up", colorClass: "bg-violet-500" },
  { status: "CONVERTED", label: "Converted", colorClass: "bg-emerald-600" },
  { status: "LOST", label: "Lost", colorClass: "bg-rose-500" },
];

export function DashboardClient() {
  const [period, setPeriod] = useState<DashboardPeriod>("30d");
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  useEffect(() => {
    let active = true;
    fetchDashboardSummary(period)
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
  }, [period, refreshNonce]);

  const handleRefresh = useCallback(() => {
    setLoading(true);
    setErrorMessage(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  const tz = data?.timezone || DEFAULT_BUSINESS_TIMEZONE;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Dashboard"
        description={`Live pipeline, follow-up queue, and conversion overview (${tz}).`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={period}
              onValueChange={(value) => {
                const next = (value || "30d") as DashboardPeriod;
                if (next === period) return;
                setLoading(true);
                setPeriod(next);
              }}
            >
              <SelectTrigger
                aria-label="Analytics period"
                className="w-36"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="7d">Last 7 days</SelectItem>
                  <SelectItem value="30d">Last 30 days</SelectItem>
                  <SelectItem value="this_month">This month</SelectItem>
                  <SelectItem value="all">All time</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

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

            <Button nativeButton={false} render={<Link href="/follow-ups" />}>
              <CalendarClock data-icon="inline-start" />
              Open follow-ups
            </Button>
          </div>
        }
      />

      {loading ? (
        <div className="flex flex-col gap-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-lg" />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-lg" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-64 w-full rounded-lg" />
            <Skeleton className="h-64 w-full rounded-lg" />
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
            <Button variant="outline" onClick={handleRefresh}>
              Retry
            </Button>
          </div>
        </div>
      ) : (
        <>
          {/* Lifetime Active Lead Pipeline */}
          <section aria-label="Active lead pipeline" className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Active pipeline (lifetime)
              </h2>
              {data.lifetime.totalArchived > 0 && (
                <span className="text-xs text-muted-foreground">
                  {data.lifetime.totalArchived} archived excluded
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Link
                href="/leads"
                className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Total active leads</span>
                  <Users className="size-4" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.totalActive}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.lifetime.conversion.openCount} open in pipeline
                </p>
              </Link>

              <Link
                href="/leads?status=NEW"
                className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>New leads</span>
                  <UserPlus className="size-4 text-sky-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.byStatus.NEW}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Awaiting first contact
                </p>
              </Link>

              <Link
                href="/leads?status=INTERESTED"
                className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Interested leads</span>
                  <TrendingUp className="size-4 text-amber-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.byStatus.INTERESTED}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.lifetime.byStatus.FOLLOW_UP} in follow-up stage
                </p>
              </Link>

              <Link
                href="/leads?status=CONVERTED"
                className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Converted leads</span>
                  <UserCheck className="size-4 text-emerald-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.byStatus.CONVERTED}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.lifetime.conversion.conversionRate}% of active leads
                </p>
              </Link>

              <Link
                href="/leads?status=LOST"
                className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Lost leads</span>
                  <XCircle className="size-4 text-rose-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.byStatus.LOST}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.lifetime.conversion.lossRate}% loss rate
                </p>
              </Link>
            </div>
          </section>

          {/* Live Follow-up Queue */}
          <section aria-label="Follow-up queue" className="flex flex-col gap-2.5">
            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Follow-up queue (live)
            </h2>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Link
                href="/follow-ups?view=all"
                className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Pending follow-ups</span>
                  {data.followUps.overdue > 0 && (
                    <Badge variant="destructive" className="font-mono tabular-nums">
                      {data.followUps.overdue} overdue
                    </Badge>
                  )}
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.followUps.pending}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  All open scheduled callbacks
                </p>
              </Link>

              <Link
                href="/follow-ups?view=overdue"
                className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Overdue</span>
                  <CalendarClock className="size-4 text-rose-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.followUps.overdue}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Scheduled before now
                </p>
              </Link>

              <Link
                href="/follow-ups?view=today"
                className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Due today</span>
                  <CalendarClock className="size-4 text-amber-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.followUps.dueToday}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Remaining today ({tz})
                </p>
              </Link>

              <Link
                href="/follow-ups?view=upcoming"
                className="rounded-lg border border-border bg-card p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Upcoming follow-ups</span>
                  <CheckCircle2 className="size-4 text-emerald-600" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.followUps.upcoming}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.followUps.completed} completed total
                </p>
              </Link>
            </div>
          </section>

          {/* Conversion Summary + Pipeline Distribution */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="text-base font-medium">
                  Conversion &amp; pipeline summary
                </CardTitle>
                <CardDescription>
                  Selected period: {data.period.label}
                  {data.period.fromDate && data.period.toDate
                    ? ` (${data.period.fromDate} to ${data.period.toDate})`
                    : ""}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="rounded-lg border border-border bg-background p-3">
                    <p className="text-xs text-muted-foreground">
                      Leads in period
                    </p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                      {data.periodSummary.leadsCreated}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-background p-3">
                    <p className="text-xs text-muted-foreground">
                      Admissions in period
                    </p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                      {data.periodSummary.admissions}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-background p-3">
                    <p className="text-xs text-muted-foreground">
                      Overall conversion
                    </p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                      {data.lifetime.conversion.conversionRate}%
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-background p-3">
                    <p className="text-xs text-muted-foreground">
                      Closed win rate
                    </p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                      {data.lifetime.conversion.decidedConversionRate}%
                    </p>
                  </div>
                </div>

                {data.lifetime.totalActive === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Add leads to view pipeline status distribution.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div
                      className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
                      role="img"
                      aria-label="Active leads distribution by status"
                    >
                      {STATUS_BAR_SEGMENTS.map((seg) => {
                        const count = data.lifetime.byStatus[seg.status] ?? 0;
                        if (count === 0) return null;
                        const pct = (count / data.lifetime.totalActive) * 100;
                        return (
                          <div
                            key={seg.status}
                            className={seg.colorClass}
                            style={{ width: `${pct}%` }}
                            title={`${seg.label}: ${count}`}
                          />
                        );
                      })}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                      {STATUS_BAR_SEGMENTS.map((seg) => (
                        <Link
                          key={seg.status}
                          href={`/leads?status=${seg.status}`}
                          className="inline-flex items-center gap-1.5 hover:text-foreground"
                        >
                          <span
                            className={`size-2 rounded-full ${seg.colorClass}`}
                          />
                          <span>{seg.label}:</span>
                          <span className="font-mono font-medium tabular-nums text-foreground">
                            {data.lifetime.byStatus[seg.status] ?? 0}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Today's Attention Queue */}
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-medium">
                  Attention queue
                </CardTitle>
                <CardDescription>
                  Overdue &amp; due-today callbacks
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
              <CardContent>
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
                  <div className="flex flex-col gap-2.5">
                    {data.followUps.attentionQueue.map((item) => (
                      <Link
                        key={item.id}
                        href={`/leads/${item.leadId}`}
                        className="flex flex-col gap-1 rounded-md border border-border p-2.5 transition-colors hover:bg-muted/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-medium text-foreground">
                            {item.leadName}
                          </span>
                          {item.isOverdue ? (
                            <Badge variant="destructive">Overdue</Badge>
                          ) : (
                            <Badge variant="secondary">Today</Badge>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                          <CommunicationMethodBadge
                            method={item.communicationMethod}
                          />
                          <span className="font-mono tabular-nums">
                            {formatDateTimeInZone(item.scheduledAt, tz)}
                          </span>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Lead Source Analysis & Course Breakdown */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-medium">
                  Lead source analysis
                </CardTitle>
                <CardDescription>
                  Volume and conversion by source ({data.period.label})
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.periodSummary.sourceBreakdown.length === 0 ? (
                  <Empty className="border border-border py-8">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Users />
                      </EmptyMedia>
                      <EmptyTitle>No leads in selected period</EmptyTitle>
                      <EmptyDescription>
                        Switch period to All time or add new student enquiries.
                      </EmptyDescription>
                    </EmptyHeader>
                    <EmptyContent>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setLoading(true);
                          setPeriod("all");
                        }}
                      >
                        Show all time
                      </Button>
                    </EmptyContent>
                  </Empty>
                ) : (
                  <div className="flex flex-col gap-3">
                    {data.periodSummary.sourceBreakdown.map((src) => {
                      const maxLeads = Math.max(
                        ...data.periodSummary.sourceBreakdown.map(
                          (s) => s.totalLeads
                        ),
                        1
                      );
                      const widthPct = Math.max(
                        6,
                        Math.round((src.totalLeads / maxLeads) * 100)
                      );
                      const href = src.sourceId
                        ? `/leads?sourceId=${src.sourceId}`
                        : "/leads";
                      return (
                        <Link
                          key={src.sourceId || src.name}
                          href={href}
                          className="group flex flex-col gap-1.5 rounded-md p-1.5 transition-colors hover:bg-muted/40"
                        >
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-foreground group-hover:underline">
                              {src.name}
                            </span>
                            <span className="font-mono text-xs tabular-nums text-muted-foreground">
                              {src.totalLeads} leads • {src.convertedLeads}{" "}
                              converted ({src.conversionRate}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base font-medium">
                  Course interest summary
                </CardTitle>
                <CardDescription>
                  Enquiries and admissions by course ({data.period.label})
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.periodSummary.courseBreakdown.length === 0 ? (
                  <Empty className="border border-border py-8">
                    <EmptyHeader>
                      <EmptyMedia variant="icon">
                        <Users />
                      </EmptyMedia>
                      <EmptyTitle>No course enquiries in period</EmptyTitle>
                      <EmptyDescription>
                        Leads created in the selected period will appear here.
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <div className="flex flex-col gap-3">
                    {data.periodSummary.courseBreakdown.map((course) => {
                      const maxLeads = Math.max(
                        ...data.periodSummary.courseBreakdown.map(
                          (c) => c.totalLeads
                        ),
                        1
                      );
                      const widthPct = Math.max(
                        6,
                        Math.round((course.totalLeads / maxLeads) * 100)
                      );
                      const href = course.courseId
                        ? `/leads?courseId=${course.courseId}`
                        : "/leads";
                      return (
                        <Link
                          key={course.courseId || course.name}
                          href={href}
                          className="group flex flex-col gap-1.5 rounded-md p-1.5 transition-colors hover:bg-muted/40"
                        >
                          <div className="flex items-center justify-between text-sm">
                            <span className="truncate font-medium text-foreground group-hover:underline">
                              {course.name}
                            </span>
                            <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                              {course.totalLeads} leads • {course.convertedLeads}{" "}
                              converted ({course.conversionRate}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-emerald-600"
                              style={{ width: `${widthPct}%` }}
                            />
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Daily Trend & Recent Activity */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-medium">
                  Lead trend
                </CardTitle>
                <CardDescription>
                  Daily new enquiries ({data.period.label})
                </CardDescription>
              </CardHeader>
              <CardContent>
                {data.periodSummary.dailyTrend.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No lead activity recorded in {data.period.label.toLowerCase()}.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div
                      className="flex h-36 items-end gap-1.5 border-b border-border pb-2"
                      role="img"
                      aria-label="Daily lead creation trend"
                    >
                      {data.periodSummary.dailyTrend.map((day) => {
                        const maxDay = Math.max(
                          ...data.periodSummary.dailyTrend.map(
                            (d) => d.totalLeads
                          ),
                          1
                        );
                        const heightPct = Math.max(
                          10,
                          Math.round((day.totalLeads / maxDay) * 100)
                        );
                        return (
                          <div
                            key={day.date}
                            className="flex flex-1 flex-col items-center justify-end gap-1"
                            title={`${day.date}: ${day.totalLeads} leads (${day.convertedLeads} converted)`}
                          >
                            <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                              {day.totalLeads}
                            </span>
                            <div
                              className="w-full max-w-8 rounded-t bg-primary/85"
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex justify-between font-mono text-[11px] text-muted-foreground">
                      <span>{data.periodSummary.dailyTrend[0]?.date}</span>
                      <span>
                        {
                          data.periodSummary.dailyTrend[
                            data.periodSummary.dailyTrend.length - 1
                          ]?.date
                        }
                      </span>
                    </div>
                  </div>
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
                        className="flex items-start justify-between gap-3 py-2 text-sm transition-colors hover:bg-muted/30"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">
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
        </>
      )}
    </div>
  );
}
