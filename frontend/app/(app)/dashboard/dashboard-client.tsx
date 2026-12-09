"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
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

const PERIOD_OPTIONS: Array<{ value: DashboardPeriod; label: string }> = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "this_month", label: "This month" },
  { value: "all", label: "All time" },
];

const STATUS_BAR_SEGMENTS: Array<{
  status: LeadStatus;
  label: string;
  colorClass: string;
}> = [
  { status: "NEW", label: "New", colorClass: "bg-sky-500" },
  { status: "CONTACTED", label: "Contacted", colorClass: "bg-indigo-500" },
  { status: "INTERESTED", label: "Interested", colorClass: "bg-amber-500" },
  { status: "FOLLOW_UP", label: "Follow-up", colorClass: "bg-violet-500" },
  { status: "CONVERTED", label: "Converted", colorClass: "bg-emerald-500" },
  { status: "LOST", label: "Lost", colorClass: "bg-rose-500" },
];

const KPI_LINK_CLASS =
  "group rounded-xl border border-border bg-card p-4 transition-[transform,background-color,border-color] duration-150 ease-out hover:-translate-y-0.5 hover:border-foreground/20 hover:bg-accent/35 active:translate-y-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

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
              items={PERIOD_OPTIONS}
              onValueChange={(value) => {
                const next = (value || "30d") as DashboardPeriod;
                if (next === period) return;
                setLoading(true);
                setPeriod(next);
              }}
            >
              <SelectTrigger aria-label="Analytics period" className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {PERIOD_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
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
        <div className="flex flex-col gap-5">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-xl" />
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            <Skeleton className="h-64 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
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
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="flex flex-col gap-6"
        >
          {/* Live Follow-up Queue first for daily operational priority */}
          <section aria-label="Follow-up queue" className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-foreground">
                Follow-up queue (live)
              </h2>
              <Link
                href="/follow-ups"
                className="text-xs text-muted-foreground transition-colors hover:text-foreground"
              >
                Open workspace →
              </Link>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Link href="/follow-ups?view=all" className={KPI_LINK_CLASS}>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Pending follow-ups</span>
                  {data.followUps.overdue > 0 && (
                    <Badge
                      variant="destructive"
                      className="font-mono tabular-nums"
                    >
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

              <Link href="/follow-ups?view=overdue" className={KPI_LINK_CLASS}>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Overdue</span>
                  <CalendarClock className="size-4 text-status-danger-fg" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.followUps.overdue}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Scheduled before now
                </p>
              </Link>

              <Link href="/follow-ups?view=today" className={KPI_LINK_CLASS}>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Due today</span>
                  <CalendarClock className="size-4 text-status-warning-fg" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.followUps.dueToday}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Remaining today ({tz})
                </p>
              </Link>

              <Link href="/follow-ups?view=upcoming" className={KPI_LINK_CLASS}>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Upcoming follow-ups</span>
                  <CheckCircle2 className="size-4 text-status-success-fg" />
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

          {/* Lifetime Active Lead Pipeline */}
          <section
            aria-label="Active lead pipeline"
            className="flex flex-col gap-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-medium text-foreground">
                Active pipeline (lifetime)
              </h2>
              {data.lifetime.totalArchived > 0 && (
                <span className="text-xs text-muted-foreground">
                  {data.lifetime.totalArchived} archived excluded
                </span>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <Link href="/leads" className={KPI_LINK_CLASS}>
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

              <Link href="/leads?status=NEW" className={KPI_LINK_CLASS}>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>New leads</span>
                  <UserPlus className="size-4 text-status-info-fg" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.byStatus.NEW}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Awaiting first contact
                </p>
              </Link>

              <Link href="/leads?status=INTERESTED" className={KPI_LINK_CLASS}>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Interested leads</span>
                  <TrendingUp className="size-4 text-status-warning-fg" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.byStatus.INTERESTED}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.lifetime.byStatus.FOLLOW_UP} in follow-up stage
                </p>
              </Link>

              <Link href="/leads?status=CONVERTED" className={KPI_LINK_CLASS}>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Converted leads</span>
                  <UserCheck className="size-4 text-status-success-fg" />
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.byStatus.CONVERTED}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.lifetime.conversion.conversionRate}% of active leads
                </p>
              </Link>

              <Link href="/leads?status=LOST" className={KPI_LINK_CLASS}>
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Lost leads</span>
                  <XCircle className="size-4 text-status-danger-fg" />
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

          {/* Conversion Summary + Attention Queue */}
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
                  <div className="rounded-lg border border-border bg-background/60 p-3">
                    <p className="text-xs text-muted-foreground">
                      Leads in period
                    </p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                      {data.periodSummary.leadsCreated}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-background/60 p-3">
                    <p className="text-xs text-muted-foreground">
                      Admissions in period
                    </p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                      {data.periodSummary.admissions}
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-background/60 p-3">
                    <p className="text-xs text-muted-foreground">
                      Overall conversion
                    </p>
                    <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
                      {data.lifetime.conversion.conversionRate}%
                    </p>
                  </div>
                  <div className="rounded-lg border border-border bg-background/60 p-3">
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
                  <div className="flex flex-col gap-2.5">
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
                          <motion.div
                            key={seg.status}
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 0.4, ease: "easeOut" }}
                            className={seg.colorClass}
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
                          className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground"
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
                  <div className="flex flex-col gap-2">
                    {data.followUps.attentionQueue.map((item) => (
                      <Link
                        key={item.id}
                        href={`/leads/${item.leadId}`}
                        className="flex flex-col gap-1.5 rounded-lg border border-border bg-background/50 p-3 transition-colors hover:border-foreground/20 hover:bg-accent/35"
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
                  <div className="flex flex-col gap-2">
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
                          className="group flex flex-col gap-1.5 rounded-lg p-2 transition-colors hover:bg-accent/40"
                        >
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <span className="font-medium text-foreground group-hover:underline">
                              {src.name}
                            </span>
                            <span className="font-mono text-xs tabular-nums text-muted-foreground">
                              {src.totalLeads} leads • {src.convertedLeads}{" "}
                              converted ({src.conversionRate}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${widthPct}%` }}
                              transition={{ duration: 0.4, ease: "easeOut" }}
                              className="h-full rounded-full bg-primary"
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
                  <div className="flex flex-col gap-2">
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
                          className="group flex flex-col gap-1.5 rounded-lg p-2 transition-colors hover:bg-accent/40"
                        >
                          <div className="flex items-center justify-between gap-2 text-sm">
                            <span className="truncate font-medium text-foreground group-hover:underline">
                              {course.name}
                            </span>
                            <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                              {course.totalLeads} leads • {course.convertedLeads}{" "}
                              converted ({course.conversionRate}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${widthPct}%` }}
                              transition={{ duration: 0.4, ease: "easeOut" }}
                              className="h-full rounded-full bg-emerald-500"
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
                    No lead activity recorded in{" "}
                    {data.period.label.toLowerCase()}.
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
                          12,
                          Math.round((day.totalLeads / maxDay) * 100)
                        );
                        return (
                          <div
                            key={day.date}
                            className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                            title={`${day.date}: ${day.totalLeads} leads (${day.convertedLeads} converted)`}
                          >
                            <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                              {day.totalLeads}
                            </span>
                            <motion.div
                              initial={{ height: 0 }}
                              animate={{ height: `${heightPct}%` }}
                              transition={{ duration: 0.35, ease: "easeOut" }}
                              className="w-full max-w-8 rounded-t bg-primary/85 transition-colors hover:bg-primary"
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
                        className="flex items-start justify-between gap-3 py-2.5 text-sm transition-colors first:pt-0 last:pb-0 hover:text-primary"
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
        </motion.div>
      )}
    </div>
  );
}
