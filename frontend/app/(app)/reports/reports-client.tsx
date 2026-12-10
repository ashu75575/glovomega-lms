"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, RefreshCw, Users } from "lucide-react";
import {
  fetchDashboardSummary,
  type DashboardPeriod,
  type DashboardSummary,
} from "@/lib/followups-api";
import { DEFAULT_BUSINESS_TIMEZONE } from "@/lib/datetime";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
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
  { value: "today", label: "Daily (Today)" },
  { value: "7d", label: "Weekly (7 days)" },
  { value: "this_month", label: "Monthly (This month)" },
  { value: "30d", label: "Last 30 days" },
  { value: "all", label: "All time" },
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
      className="group -mx-2 grid grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-2 py-2.5 text-sm transition-colors hover:bg-accent/40"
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

      <div className="flex w-24 shrink-0 items-baseline justify-end gap-1 font-mono text-xs tabular-nums">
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

export function ReportsClient() {
  const [period, setPeriod] = useState<DashboardPeriod>("7d");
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
          err instanceof Error ? err.message : "Unable to load reports."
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
  const periodConversionRate =
    data && data.periodSummary.leadsCreated > 0
      ? Number(
          (
            (data.periodSummary.admissions / data.periodSummary.leadsCreated) *
            100
          ).toFixed(1)
        )
      : 0;

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Reporting Period Selector */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="text-xl font-semibold tracking-[-0.02em] text-foreground">
            Reports &amp; Analytics
          </h1>
          <p className="text-sm text-muted-foreground">
            Daily, weekly, and monthly lead generation, conversion rates, and
            source performance ({tz})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={period}
            items={PERIOD_OPTIONS}
            onValueChange={(value) => {
              const next = (value || "7d") as DashboardPeriod;
              if (next === period) return;
              setLoading(true);
              setPeriod(next);
            }}
          >
            <SelectTrigger aria-label="Reporting period" className="w-48">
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
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col gap-6">
          <Skeleton className="h-24 w-full rounded-lg" />
          <Skeleton className="h-64 w-full rounded-lg" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Skeleton className="h-64 w-full rounded-lg" />
            <Skeleton className="h-64 w-full rounded-lg" />
          </div>
        </div>
      ) : errorMessage || !data ? (
        <div className="flex flex-col gap-3">
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>
              {errorMessage || "Reports data unavailable."}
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
          {/* Reporting Period Summary Strip */}
          <section aria-label="Reporting period summary">
            <div className="grid grid-cols-1 divide-y divide-border overflow-hidden rounded-lg border border-border bg-card sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              <div className="flex flex-col justify-between p-4">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>Leads generated</span>
                  <span className="text-[11px]">{data.period.label}</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.periodSummary.leadsCreated}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.period.fromDate && data.period.toDate
                    ? `${data.period.fromDate} to ${data.period.toDate}`
                    : "All recorded dates"}
                </p>
              </div>

              <div className="flex flex-col justify-between p-4 sm:border-t sm:border-border lg:border-t-0">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>Conversions</span>
                  <span className="text-[11px]">{data.period.label}</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.periodSummary.admissions}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {periodConversionRate}% period conversion rate
                </p>
              </div>

              <div className="flex flex-col justify-between p-4 sm:border-t sm:border-border lg:border-t-0">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>Overall conversion rate</span>
                  <span className="font-mono text-[11px] tabular-nums">
                    {data.lifetime.conversion.decidedConversionRate}% win rate
                  </span>
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.conversion.conversionRate}%
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.lifetime.conversion.convertedCount} converted of{" "}
                  {data.lifetime.totalActive} active
                </p>
              </div>

              <div className="flex flex-col justify-between p-4 sm:border-t sm:border-border lg:border-t-0">
                <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>Loss rate</span>
                  <span className="text-[11px]">Lifetime</span>
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-foreground">
                  {data.lifetime.conversion.lossRate}%
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data.lifetime.conversion.lostCount} lost ·{" "}
                  {data.lifetime.conversion.openCount} open
                </p>
              </div>
            </div>
          </section>

          {/* Historical Performance Trend */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-medium">
                Lead generation &amp; conversion trend
              </CardTitle>
              <CardDescription>
                Daily new enquiries ({data.period.label}
                {data.period.fromDate && data.period.toDate
                  ? ` · ${data.period.fromDate} to ${data.period.toDate}`
                  : ""}
                )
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
                    <div className="relative h-44 border-b border-border pb-1">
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
                                  Math.round((day.totalLeads / maxDay) * 100)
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

          {/* Source & Course Breakdowns */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-medium">
                  Lead-source analysis
                </CardTitle>
                <CardDescription>
                  Lead volume, converted leads, and conversion rate (
                  {data.period.label})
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
                          <span className="w-24 text-right">
                            Conv. % (count)
                          </span>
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

            <Card>
              <CardHeader>
                <CardTitle className="text-base font-medium">
                  Course conversion breakdown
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
                          <span className="w-24 text-right">
                            Conv. % (count)
                          </span>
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
      )}
    </div>
  );
}
