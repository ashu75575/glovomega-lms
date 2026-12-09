"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  RefreshCw,
  Users,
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
import { cn } from "cn";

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
  { status: "NEW", label: "New", colorClass: "bg-blue-500" },
  { status: "CONTACTED", label: "Contacted", colorClass: "bg-slate-400" },
  { status: "INTERESTED", label: "Interested", colorClass: "bg-amber-500" },
  { status: "FOLLOW_UP", label: "Follow-up", colorClass: "bg-violet-500" },
  { status: "CONVERTED", label: "Converted", colorClass: "bg-emerald-600" },
  { status: "LOST", label: "Lost", colorClass: "bg-rose-500" },
];

interface BreakdownRowProps {
  href: string;
  name: string;
  totalLeads: number;
  convertedLeads: number;
  conversionRate: number;
  maxLeads: number;
  barClassName?: string;
}

function BreakdownRow({
  href,
  name,
  totalLeads,
  convertedLeads,
  conversionRate,
  maxLeads,
  barClassName = "bg-primary",
}: BreakdownRowProps) {
  const widthPct = Math.max(4, Math.round((totalLeads / maxLeads) * 100));

  return (
    <Link
      href={href}
      className="group grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-sm transition-colors hover:bg-accent/40 -mx-2 px-2 rounded-md"
    >
      <span className="truncate font-medium text-foreground group-hover:underline">
        {name}
      </span>

      <div className="flex min-w-0 items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
          <div
            style={{ width: `${widthPct}%` }}
            className={cn("h-full rounded-full", barClassName)}
          />
        </div>
        <span className="w-7 shrink-0 text-right font-mono text-xs tabular-nums text-foreground">
          {totalLeads}
        </span>
      </div>

      <div className="flex w-20 shrink-0 items-baseline justify-end gap-1 font-mono text-xs tabular-nums">
        <span className="font-medium text-foreground">{conversionRate}%</span>
        <span className="text-[11px] text-muted-foreground">
          ({convertedLeads})
        </span>
      </div>
    </Link>
  );
}

function buildDailyTrendSeries(summary: DashboardSummary) {
  const raw = summary.periodSummary.dailyTrend;
  if (raw.length === 0) return [];

  const byDate = new Map(raw.map((d) => [d.date, d]));
  const startKey = summary.period.fromDate || raw[0].date;
  const endKey = summary.period.toDate || raw[raw.length - 1].date;

  const [sy, sm, sd] = startKey.split("-").map(Number);
  const [ey, em, ed] = endKey.split("-").map(Number);
  const startMs = Date.UTC(sy, sm - 1, sd);
  const endMs = Date.UTC(ey, em - 1, ed);

  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) {
    return raw;
  }

  const dayMs = 24 * 60 * 60 * 1000;
  const totalDays = Math.round((endMs - startMs) / dayMs) + 1;
  // Guard against unbounded all-time ranges spanning many years
  if (totalDays > 366) {
    return raw;
  }

  const filled: Array<{
    date: string;
    totalLeads: number;
    convertedLeads: number;
  }> = [];
  for (let i = 0; i < totalDays; i++) {
    const dt = new Date(startMs + i * dayMs);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const d = String(dt.getUTCDate()).padStart(2, "0");
    const key = `${y}-${m}-${d}`;
    const existing = byDate.get(key);
    filled.push({
      date: key,
      totalLeads: existing?.totalLeads ?? 0,
      convertedLeads: existing?.convertedLeads ?? 0,
    });
  }
  return filled;
}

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
      {/* Single semantic page heading + workspace controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-foreground">
            Dashboard
          </h1>
          <p className="text-sm text-muted-foreground">
            Live pipeline, follow-up queue, and conversion overview ({tz})
          </p>
        </div>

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

          <Button
            size="sm"
            nativeButton={false}
            render={<Link href="/follow-ups" />}
          >
            <CalendarClock data-icon="inline-start" />
            Open follow-ups
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-24 w-full rounded-lg" />
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="flex flex-col gap-6 lg:col-span-7">
              <Skeleton className="h-64 w-full rounded-lg" />
              <Skeleton className="h-60 w-full rounded-lg" />
              <Skeleton className="h-56 w-full rounded-lg" />
            </div>
            <div className="flex flex-col gap-6 lg:col-span-5">
              <Skeleton className="h-80 w-full rounded-lg" />
              <Skeleton className="h-52 w-full rounded-lg" />
              <Skeleton className="h-56 w-full rounded-lg" />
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
          {/* Primary KPI Strip */}
          <section aria-label="Key metrics">
            <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              <Link
                href="/leads"
                className="group flex flex-col justify-between p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>Active leads</span>
                  {data.lifetime.totalArchived > 0 && (
                    <span className="font-mono text-[11px] tabular-nums">
                      {data.lifetime.totalArchived} archived
                    </span>
                  )}
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.totalActive}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.lifetime.conversion.openCount} open in pipeline
                </p>
              </Link>

              <Link
                href="/leads"
                className="group flex flex-col justify-between p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:border-t sm:border-border lg:border-t-0"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>Leads in period</span>
                  <span className="text-[11px]">{data.period.label}</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.periodSummary.leadsCreated}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.periodSummary.admissions} admissions in period
                </p>
              </Link>

              <Link
                href="/leads?status=CONVERTED"
                className="group flex flex-col justify-between p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:border-t sm:border-border lg:border-t-0"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>Conversion rate</span>
                  <span className="font-mono text-[11px] tabular-nums">
                    {data.lifetime.conversion.decidedConversionRate}% win rate
                  </span>
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.conversion.conversionRate}%
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.lifetime.byStatus.CONVERTED} converted ·{" "}
                  {data.lifetime.conversion.lossRate}% loss rate
                </p>
              </Link>

              <Link
                href="/follow-ups?view=all"
                className="group flex flex-col justify-between p-4 transition-colors hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:border-t sm:border-border lg:border-t-0"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>Pending follow-ups</span>
                  {data.followUps.overdue > 0 && (
                    <Badge
                      variant="destructive"
                      className="h-5 px-1.5 font-mono text-[11px] tabular-nums"
                    >
                      {data.followUps.overdue} overdue
                    </Badge>
                  )}
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.followUps.pending}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.followUps.dueToday} due today ·{" "}
                  {data.followUps.upcoming} upcoming
                </p>
              </Link>
            </div>
          </section>

          {/* Main Workspace Grid: Pipeline + Trend (left) & Follow-ups + Activity (right) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Column */}
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-7">
              {/* Conversion & Pipeline Summary */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base font-medium">
                    Conversion &amp; pipeline summary
                  </CardTitle>
                  <CardDescription>
                    Lifetime active stages · Period: {data.period.label}
                    {data.period.fromDate && data.period.toDate
                      ? ` (${data.period.fromDate} to ${data.period.toDate})`
                      : ""}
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
                              className="group flex items-center justify-between gap-2 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent/40 -mx-2"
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

              {/* Lead Trend */}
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
                  {(() => {
                    const trend = buildDailyTrendSeries(data);
                    if (trend.length === 0) {
                      return (
                        <p className="text-sm text-muted-foreground">
                          No lead activity recorded in{" "}
                          {data.period.label.toLowerCase()}.
                        </p>
                      );
                    }

                    const maxDay = Math.max(
                      ...trend.map((d) => d.totalLeads),
                      1
                    );
                    const showBarLabels = trend.length <= 10;
                    const midIndex =
                      trend.length >= 5 ? Math.floor(trend.length / 2) : -1;

                    return (
                      <div className="flex flex-col gap-2">
                        <div className="relative h-40 border-b border-border pb-1">
                          {/* Subtle horizontal reference lines */}
                          <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 top-0 bottom-1 flex flex-col justify-between"
                          >
                            <div className="border-t border-dashed border-border/60" />
                            <div className="border-t border-dashed border-border/60" />
                            <div />
                          </div>

                          <div
                            className="relative z-10 flex h-full items-end gap-[2px] sm:gap-1"
                            role="img"
                            aria-label="Daily lead creation trend"
                          >
                            {trend.map((day) => {
                              const heightPct =
                                day.totalLeads === 0
                                  ? 4
                                  : Math.max(
                                      8,
                                      Math.round(
                                        (day.totalLeads / maxDay) * 100
                                      )
                                    );
                              return (
                                <div
                                  key={day.date}
                                  className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                                  title={`${day.date}: ${day.totalLeads} leads (${day.convertedLeads} converted)`}
                                >
                                  {showBarLabels && (
                                    <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                                      {day.totalLeads}
                                    </span>
                                  )}
                                  <div
                                    style={{ height: `${heightPct}%` }}
                                    className={cn(
                                      "w-full max-w-8 rounded-t transition-colors",
                                      day.totalLeads === 0
                                        ? "bg-muted"
                                        : "bg-primary/80 group-hover:bg-primary"
                                    )}
                                  />
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="flex items-center justify-between font-mono text-[11px] tabular-nums text-muted-foreground">
                          <span>{trend[0]?.date}</span>
                          {midIndex > 0 && (
                            <span className="hidden sm:inline">
                              {trend[midIndex]?.date}
                            </span>
                          )}
                          <span>{trend[trend.length - 1]?.date}</span>
                        </div>
                      </div>
                    );
                  })()}
                </CardContent>
              </Card>

              {/* Lead Source Analysis */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base font-medium">
                    Lead source analysis
                  </CardTitle>
                  <CardDescription>
                    Volume and conversion rate by source ({data.period.label})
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
                    (() => {
                      const maxLeads = Math.max(
                        ...data.periodSummary.sourceBreakdown.map(
                          (s) => s.totalLeads
                        ),
                        1
                      );
                      return (
                        <div className="flex flex-col">
                          <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] items-center gap-3 border-b border-border pb-2 text-[11px] font-medium text-muted-foreground">
                            <span>Source</span>
                            <span className="text-right">Volume</span>
                            <span className="w-20 text-right">Conv. rate</span>
                          </div>
                          <div className="flex flex-col divide-y divide-border">
                            {data.periodSummary.sourceBreakdown.map((src) => (
                              <BreakdownRow
                                key={src.sourceId || src.name}
                                href={
                                  src.sourceId
                                    ? `/leads?sourceId=${src.sourceId}`
                                    : "/leads"
                                }
                                name={src.name}
                                totalLeads={src.totalLeads}
                                convertedLeads={src.convertedLeads}
                                conversionRate={src.conversionRate}
                                maxLeads={maxLeads}
                                barClassName="bg-primary"
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })()
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right Column */}
            <div className="flex min-w-0 flex-col gap-6 lg:col-span-5">
              {/* Actionable Follow-up Queue */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base font-medium">
                    Follow-up queue
                  </CardTitle>
                  <CardDescription>
                    Prioritized overdue &amp; due-today callbacks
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
                  {/* Actionable Queue Summary Strip */}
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

                  {/* Attention Queue Rows */}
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
                          className="group flex items-start justify-between gap-3 rounded-md px-2 py-2.5 transition-colors first:pt-1 last:pb-1 hover:bg-accent/40 -mx-2"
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

              {/* Recent Activity */}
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
                          className="group flex items-start justify-between gap-3 rounded-md px-2 py-2.5 text-sm transition-colors first:pt-0 last:pb-0 hover:bg-accent/40 -mx-2"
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
              {/* Course Interest Summary */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-base font-medium">
                    Course interest summary
                  </CardTitle>
                  <CardDescription>
                    Enquiries and conversion rate by course ({data.period.label})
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
                    (() => {
                      const maxLeads = Math.max(
                        ...data.periodSummary.courseBreakdown.map(
                          (c) => c.totalLeads
                        ),
                        1
                      );
                      return (
                        <div className="flex flex-col">
                          <div className="grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] items-center gap-3 border-b border-border pb-2 text-[11px] font-medium text-muted-foreground">
                            <span>Course</span>
                            <span className="text-right">Volume</span>
                            <span className="w-20 text-right">Conv. rate</span>
                          </div>
                          <div className="flex flex-col divide-y divide-border">
                            {data.periodSummary.courseBreakdown.map((course) => (
                              <BreakdownRow
                                key={course.courseId || course.name}
                                href={
                                  course.courseId
                                    ? `/leads?courseId=${course.courseId}`
                                    : "/leads"
                                }
                                name={course.name}
                                totalLeads={course.totalLeads}
                                convertedLeads={course.convertedLeads}
                                conversionRate={course.conversionRate}
                                maxLeads={maxLeads}
                                barClassName="bg-emerald-600"
                              />
                            ))}
                          </div>
                        </div>
                      );
                    })()
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
