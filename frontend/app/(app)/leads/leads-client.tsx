"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowRight,
  MoreHorizontal,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import {
  archiveLead,
  deleteLead,
  fetchLeadOptions,
  fetchLeads,
  restoreLead,
  type CourseOption,
  type LeadSummary,
  type PaginationMeta,
  type SourceOption,
} from "@/lib/followups-api";
import {
  DEFAULT_BUSINESS_TIMEZONE,
  formatDateTimeInZone,
  getDateRangePresetBounds,
  type DateRangePreset,
} from "@/lib/datetime";
import { PageHeader } from "@/components/shared/page-header";
import {
  FollowUpStatusBadge,
  LeadStatusBadge,
  PriorityBadge,
  type LeadStatus,
  type PriorityLevel,
} from "@/components/shared/status-badge";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { LeadFormDialog } from "@/components/leads/lead-form-dialog";
import { LeadStatusDialog } from "@/components/leads/lead-status-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type ArchiveScope = "active" | "archived" | "all";
type DateFilterOption = "" | DateRangePreset | "CUSTOM";
type SortOption =
  | "createdAt_desc"
  | "createdAt_asc"
  | "updatedAt_desc"
  | "name_asc";

export function LeadsClient() {
  const searchParams = useSearchParams();
  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<LeadStatus | "">(() => {
    const param = searchParams.get("status")?.toUpperCase();
    const valid: LeadStatus[] = [
      "NEW",
      "CONTACTED",
      "INTERESTED",
      "FOLLOW_UP",
      "CONVERTED",
      "LOST",
    ];
    return param && valid.includes(param as LeadStatus)
      ? (param as LeadStatus)
      : "";
  });
  const [priorityFilter, setPriorityFilter] = useState<PriorityLevel | "">("");
  const [courseFilter, setCourseFilter] = useState(
    () => searchParams.get("courseId") || ""
  );
  const [sourceFilter, setSourceFilter] = useState(
    () => searchParams.get("sourceId") || ""
  );
  const [datePreset, setDatePreset] = useState<DateFilterOption>("");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [archiveScope, setArchiveScope] = useState<ArchiveScope>("active");
  const [sortBy, setSortBy] = useState<SortOption>("createdAt_desc");
  const [page, setPage] = useState(1);

  const [leads, setLeads] = useState<LeadSummary[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [sources, setSources] = useState<SourceOption[]>([]);

  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState<LeadSummary | null>(null);
  const [statusLead, setStatusLead] = useState<LeadSummary | null>(null);
  const [archivingLead, setArchivingLead] = useState<LeadSummary | null>(null);
  const [deletingLead, setDeletingLead] = useState<LeadSummary | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetchLeadOptions()
      .then((opts) => {
        if (!active) return;
        setCourses(opts.courses);
        setSources(opts.sources);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  function handleSearchChange(nextValue: string) {
    setSearchInput(nextValue);
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      const trimmed = nextValue.trim();
      if (trimmed !== debouncedSearch) {
        setLoading(true);
        setDebouncedSearch(trimmed);
        setPage(1);
      }
    }, 250);
  }

  const dateBounds = useMemo(() => {
    if (!datePreset) return { createdFrom: undefined, createdTo: undefined };
    if (datePreset === "CUSTOM") {
      return {
        createdFrom: customFrom || undefined,
        createdTo: customTo || undefined,
      };
    }
    const { from, to } = getDateRangePresetBounds(datePreset);
    return { createdFrom: from, createdTo: to };
  }, [datePreset, customFrom, customTo]);

  const dateRangeError =
    dateBounds.createdFrom &&
    dateBounds.createdTo &&
    dateBounds.createdFrom > dateBounds.createdTo
      ? "End date must be on or after start date."
      : null;

  useEffect(() => {
    if (dateRangeError) {
      return;
    }

    let active = true;
    fetchLeads({
      search: debouncedSearch,
      status: statusFilter,
      priority: priorityFilter,
      courseId: courseFilter || undefined,
      sourceId: sourceFilter || undefined,
      archived: archiveScope,
      createdFrom: dateBounds.createdFrom,
      createdTo: dateBounds.createdTo,
      sort: sortBy,
      page,
      limit: 20,
    })
      .then((data) => {
        if (!active) return;
        setLeads(data.items);
        setPagination(data.pagination);
        setErrorMessage(null);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMessage(
          err instanceof Error ? err.message : "Unable to load leads."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    debouncedSearch,
    statusFilter,
    priorityFilter,
    courseFilter,
    sourceFilter,
    archiveScope,
    dateBounds.createdFrom,
    dateBounds.createdTo,
    dateRangeError,
    sortBy,
    page,
    refreshNonce,
  ]);

  const triggerReload = useCallback(() => {
    setLoading(true);
    setErrorMessage(null);
    setRefreshNonce((n) => n + 1);
  }, []);

  const hasActiveFilters = useMemo(
    () =>
      Boolean(
        debouncedSearch ||
          statusFilter ||
          priorityFilter ||
          courseFilter ||
          sourceFilter ||
          datePreset ||
          customFrom ||
          customTo ||
          archiveScope !== "active"
      ),
    [
      debouncedSearch,
      statusFilter,
      priorityFilter,
      courseFilter,
      sourceFilter,
      datePreset,
      customFrom,
      customTo,
      archiveScope,
    ]
  );

  function handleClearFilters() {
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    if (!hasActiveFilters && sortBy === "createdAt_desc") return;
    setLoading(true);
    setSearchInput("");
    setDebouncedSearch("");
    setStatusFilter("");
    setPriorityFilter("");
    setCourseFilter("");
    setSourceFilter("");
    setDatePreset("");
    setCustomFrom("");
    setCustomTo("");
    setArchiveScope("active");
    setSortBy("createdAt_desc");
    setPage(1);
  }

  function openCreateLead() {
    setEditingLead(null);
    setFormOpen(true);
  }

  function openEditLead(lead: LeadSummary) {
    setEditingLead(lead);
    setFormOpen(true);
  }

  async function handleConfirmArchive() {
    if (!archivingLead) return;
    setActionLoading(true);
    try {
      await archiveLead(archivingLead.id);
      setFeedbackMessage(
        `${archivingLead.student.fullName} archived. Follow-ups and activity history remain preserved.`
      );
      setArchivingLead(null);
      triggerReload();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : "Unable to archive lead."
      );
      setArchivingLead(null);
    } finally {
      setActionLoading(false);
    }
  }

  async function handleRestoreLead(lead: LeadSummary) {
    setActionLoading(true);
    try {
      await restoreLead(lead.id);
      setFeedbackMessage(`${lead.student.fullName} restored to active leads.`);
      triggerReload();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : "Unable to restore lead."
      );
    } finally {
      setActionLoading(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingLead) return;
    setActionLoading(true);
    try {
      await deleteLead(deletingLead.id);
      setFeedbackMessage(
        `${deletingLead.student.fullName} and associated records permanently deleted.`
      );
      setDeletingLead(null);
      triggerReload();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiError ? err.message : "Unable to delete lead."
      );
      setDeletingLead(null);
    } finally {
      setActionLoading(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Leads"
        description="Manage student enquiries, lifecycle statuses, priorities, and follow-up handoffs."
        actions={
          <Button type="button" onClick={openCreateLead}>
            <UserPlus data-icon="inline-start" />
            Add lead
          </Button>
        }
      />

      {feedbackMessage && (
        <Alert>
          <AlertDescription>{feedbackMessage}</AlertDescription>
        </Alert>
      )}

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="grid flex-1 gap-2.5 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-center">
            <div className="relative w-full lg:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                aria-label="Search leads by name, mobile, or email"
                placeholder="Search name, mobile, or email"
                value={searchInput}
                onChange={(e) => handleSearchChange(e.target.value)}
                className="pr-8 pl-8"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => handleSearchChange("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            <Select
              value={statusFilter || "ALL"}
              items={[
                { value: "ALL", label: "All statuses" },
                { value: "NEW", label: "New" },
                { value: "CONTACTED", label: "Contacted" },
                { value: "INTERESTED", label: "Interested" },
                { value: "FOLLOW_UP", label: "Follow-up" },
                { value: "CONVERTED", label: "Converted" },
                { value: "LOST", label: "Lost" },
              ]}
              onValueChange={(value) => {
                const next =
                  value === "ALL" || !value ? "" : (value as LeadStatus);
                if (next === statusFilter) return;
                setLoading(true);
                setStatusFilter(next);
                setPage(1);
              }}
            >
              <SelectTrigger
                aria-label="Filter by status"
                className="w-full lg:w-36"
              >
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">All statuses</SelectItem>
                  <SelectItem value="NEW">New</SelectItem>
                  <SelectItem value="CONTACTED">Contacted</SelectItem>
                  <SelectItem value="INTERESTED">Interested</SelectItem>
                  <SelectItem value="FOLLOW_UP">Follow-up</SelectItem>
                  <SelectItem value="CONVERTED">Converted</SelectItem>
                  <SelectItem value="LOST">Lost</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              value={priorityFilter || "ALL"}
              items={[
                { value: "ALL", label: "All priorities" },
                { value: "HIGH", label: "High" },
                { value: "MEDIUM", label: "Medium" },
                { value: "LOW", label: "Low" },
              ]}
              onValueChange={(value) => {
                const next =
                  value === "ALL" || !value ? "" : (value as PriorityLevel);
                if (next === priorityFilter) return;
                setLoading(true);
                setPriorityFilter(next);
                setPage(1);
              }}
            >
              <SelectTrigger
                aria-label="Filter by priority"
                className="w-full lg:w-34"
              >
                <SelectValue placeholder="All priorities" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">All priorities</SelectItem>
                  <SelectItem value="HIGH">High</SelectItem>
                  <SelectItem value="MEDIUM">Medium</SelectItem>
                  <SelectItem value="LOW">Low</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              value={courseFilter || "ALL"}
              onValueChange={(value) => {
                const next = value === "ALL" || !value ? "" : value;
                if (next === courseFilter) return;
                setLoading(true);
                setCourseFilter(next);
                setPage(1);
              }}
              items={[
                { value: "ALL", label: "All courses" },
                ...courses.map((c) => ({ value: c.id, label: c.name })),
              ]}
            >
              <SelectTrigger
                aria-label="Filter by course"
                className="w-full lg:w-44"
              >
                <SelectValue placeholder="All courses" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">All courses</SelectItem>
                  {courses.map((course) => (
                    <SelectItem key={course.id} value={course.id}>
                      {course.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              value={sourceFilter || "ALL"}
              onValueChange={(value) => {
                const next = value === "ALL" || !value ? "" : value;
                if (next === sourceFilter) return;
                setLoading(true);
                setSourceFilter(next);
                setPage(1);
              }}
              items={[
                { value: "ALL", label: "All sources" },
                ...sources.map((s) => ({ value: s.id, label: s.name })),
              ]}
            >
              <SelectTrigger
                aria-label="Filter by source"
                className="w-full lg:w-40"
              >
                <SelectValue placeholder="All sources" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">All sources</SelectItem>
                  {sources.map((source) => (
                    <SelectItem key={source.id} value={source.id}>
                      {source.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              value={datePreset || "ALL"}
              items={[
                { value: "ALL", label: "All dates" },
                { value: "TODAY", label: "Today" },
                { value: "LAST_7_DAYS", label: "Last 7 days" },
                { value: "LAST_30_DAYS", label: "Last 30 days" },
                { value: "THIS_MONTH", label: "This month" },
                { value: "CUSTOM", label: "Custom range" },
              ]}
              onValueChange={(value) => {
                const next = (value === "ALL" || !value ? "" : value) as DateFilterOption;
                if (next === datePreset) return;
                setDatePreset(next);
                if (next !== "CUSTOM") {
                  setCustomFrom("");
                  setCustomTo("");
                  setLoading(true);
                  setPage(1);
                } else {
                  setErrorMessage(null);
                }
              }}
            >
              <SelectTrigger
                aria-label="Filter by created date"
                className="w-full lg:w-38"
              >
                <SelectValue placeholder="All dates" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="ALL">All dates</SelectItem>
                  <SelectItem value="TODAY">Today</SelectItem>
                  <SelectItem value="LAST_7_DAYS">Last 7 days</SelectItem>
                  <SelectItem value="LAST_30_DAYS">Last 30 days</SelectItem>
                  <SelectItem value="THIS_MONTH">This month</SelectItem>
                  <SelectItem value="CUSTOM">Custom range</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            {datePreset === "CUSTOM" && (
              <div className="flex items-center gap-2 sm:col-span-2">
                <Input
                  type="date"
                  aria-label="Created from date"
                  value={customFrom}
                  max={customTo || undefined}
                  onChange={(e) => {
                    const next = e.target.value;
                    if (!next || !customTo || next <= customTo) {
                      setLoading(true);
                    }
                    setCustomFrom(next);
                    setPage(1);
                  }}
                  className="w-full lg:w-38"
                />
                <span className="text-xs text-muted-foreground">to</span>
                <Input
                  type="date"
                  aria-label="Created to date"
                  value={customTo}
                  min={customFrom || undefined}
                  onChange={(e) => {
                    const next = e.target.value;
                    if (!customFrom || !next || customFrom <= next) {
                      setLoading(true);
                    }
                    setCustomTo(next);
                    setPage(1);
                  }}
                  className="w-full lg:w-38"
                />
              </div>
            )}

            <Select
              value={archiveScope}
              items={[
                { value: "active", label: "Active" },
                { value: "archived", label: "Archived" },
                { value: "all", label: "All leads" },
              ]}
              onValueChange={(value) => {
                const next = (value as ArchiveScope) ?? "active";
                if (next === archiveScope) return;
                setLoading(true);
                setArchiveScope(next);
                setPage(1);
              }}
            >
              <SelectTrigger
                aria-label="Archive visibility"
                className="w-full lg:w-32"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="archived">Archived</SelectItem>
                  <SelectItem value="all">All leads</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            <Select
              value={sortBy}
              items={[
                { value: "createdAt_desc", label: "Newest first" },
                { value: "createdAt_asc", label: "Oldest first" },
                { value: "updatedAt_desc", label: "Recently updated" },
                { value: "name_asc", label: "Name A–Z" },
              ]}
              onValueChange={(value) => {
                const next = (value as SortOption) ?? "createdAt_desc";
                if (next === sortBy) return;
                setLoading(true);
                setSortBy(next);
                setPage(1);
              }}
            >
              <SelectTrigger aria-label="Sort leads" className="w-full lg:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="createdAt_desc">Newest first</SelectItem>
                  <SelectItem value="createdAt_asc">Oldest first</SelectItem>
                  <SelectItem value="updatedAt_desc">
                    Recently updated
                  </SelectItem>
                  <SelectItem value="name_asc">Name A–Z</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClearFilters}
              >
                Clear filters
              </Button>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={triggerReload}
            disabled={loading}
            className="self-start lg:self-auto"
          >
            <RefreshCw data-icon="inline-start" />
            Refresh
          </Button>
        </div>
      </div>

      {loading ? (
        <Card>
          <CardContent className="flex flex-col gap-3 py-4">
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
            <Skeleton className="h-12 w-full" />
          </CardContent>
        </Card>
      ) : dateRangeError || errorMessage ? (
        <div className="flex flex-col gap-3">
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{dateRangeError || errorMessage}</AlertDescription>
          </Alert>
          <div>
            <Button variant="outline" onClick={triggerReload}>
              Retry
            </Button>
          </div>
        </div>
      ) : leads.length === 0 ? (
        <Card>
          <CardContent className="py-4">
            <Empty className="border border-border py-10">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Users />
                </EmptyMedia>
                <EmptyTitle>
                  {hasActiveFilters
                    ? "No matching leads found"
                    : "No student leads yet"}
                </EmptyTitle>
                <EmptyDescription>
                  {hasActiveFilters
                    ? "Adjust your search or filters to view other student enquiries."
                    : "Add your first student enquiry to start tracking status, communication history, and follow-ups."}
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                {hasActiveFilters ? (
                  <Button variant="outline" onClick={handleClearFilters}>
                    Clear filters
                  </Button>
                ) : (
                  <Button type="button" onClick={openCreateLead}>
                    <UserPlus data-icon="inline-start" />
                    Add lead
                  </Button>
                )}
              </EmptyContent>
            </Empty>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-col gap-3 md:hidden">
            {leads.map((lead) => (
              <Card key={lead.id}>
                <CardContent className="flex flex-col gap-3 pt-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/leads/${lead.id}`}
                        className="block truncate text-sm font-medium text-foreground underline-offset-4 hover:underline"
                      >
                        {lead.student.fullName}
                      </Link>
                      <p className="font-mono text-xs tabular-nums text-muted-foreground">
                        {lead.student.mobile}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {lead.isArchived && (
                        <Badge variant="outline">Archived</Badge>
                      )}
                      <LeadStatusBadge status={lead.status} />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span>{lead.course.nameSnapshot}</span>
                    <span>•</span>
                    <span>{lead.source.nameSnapshot}</span>
                    <span>•</span>
                    <PriorityBadge priority={lead.priority} />
                  </div>

                  {lead.nextFollowUp && (
                    <div className="flex items-center gap-2 text-xs">
                      <FollowUpStatusBadge
                        status={lead.nextFollowUp.displayStatus}
                      />
                      <span className="font-mono tabular-nums text-muted-foreground">
                        {formatDateTimeInZone(
                          lead.nextFollowUp.scheduledAt,
                          DEFAULT_BUSINESS_TIMEZONE
                        )}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 border-t border-border pt-3">
                    <Button
                      variant="outline"
                      size="lg"
                      className="min-h-11"
                      nativeButton={false}
                      render={<Link href={`/leads/${lead.id}`} />}
                    >
                      View details
                      <ArrowRight data-icon="inline-end" />
                    </Button>
                    {!lead.isArchived ? (
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="min-h-11"
                        onClick={() => setStatusLead(lead)}
                      >
                        Update status
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="min-h-11"
                        disabled={actionLoading}
                        onClick={() => void handleRestoreLead(lead)}
                      >
                        Restore
                      </Button>
                    )}
                    {!lead.isArchived && (
                      <Button
                        type="button"
                        variant="outline"
                        size="lg"
                        className="min-h-11"
                        onClick={() => openEditLead(lead)}
                      >
                        Edit
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="destructive"
                      size="lg"
                      className="min-h-11"
                      onClick={() => setDeletingLead(lead)}
                    >
                      Delete
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="hidden md:block">
            <CardContent className="p-0">
              <div
                tabIndex={0}
                role="region"
                aria-label="Student leads table"
                className="max-h-[70vh] overflow-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Table>
                  <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur-xs">
                    <TableRow>
                      <TableHead className="pl-4">Student</TableHead>
                      <TableHead>Course &amp; Source</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Priority</TableHead>
                      <TableHead>Next follow-up</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead className="pr-4 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                <TableBody>
                  {leads.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell className="pl-4">
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/leads/${lead.id}`}
                              className="font-medium text-foreground underline-offset-4 hover:underline"
                            >
                              {lead.student.fullName}
                            </Link>
                            {lead.isArchived && (
                              <Badge variant="outline">Archived</Badge>
                            )}
                          </div>
                          <span className="font-mono text-xs tabular-nums text-muted-foreground">
                            {lead.student.mobile}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="text-sm text-foreground">
                            {lead.course.nameSnapshot}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {lead.source.nameSnapshot}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <LeadStatusBadge status={lead.status} />
                      </TableCell>
                      <TableCell>
                        <PriorityBadge priority={lead.priority} />
                      </TableCell>
                      <TableCell>
                        {lead.nextFollowUp ? (
                          <div className="flex items-center gap-2">
                            <FollowUpStatusBadge
                              status={lead.nextFollowUp.displayStatus}
                            />
                            <span className="font-mono text-xs tabular-nums text-muted-foreground">
                              {formatDateTimeInZone(
                                lead.nextFollowUp.scheduledAt,
                                DEFAULT_BUSINESS_TIMEZONE
                              )}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            None
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs tabular-nums text-muted-foreground">
                        {lead.createdAt
                          ? formatDateTimeInZone(
                              lead.createdAt,
                              DEFAULT_BUSINESS_TIMEZONE
                            )
                          : "—"}
                      </TableCell>
                      <TableCell className="pr-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="sm"
                            nativeButton={false}
                            render={<Link href={`/leads/${lead.id}`} />}
                          >
                            View
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger
                              render={
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="icon-sm"
                                  aria-label={`Actions for ${lead.student.fullName}`}
                                />
                              }
                            >
                              <MoreHorizontal />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuGroup>
                                {!lead.isArchived && (
                                  <>
                                    <DropdownMenuItem
                                      onClick={() => openEditLead(lead)}
                                    >
                                      <Pencil />
                                      <span>Edit lead</span>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                      onClick={() => setStatusLead(lead)}
                                    >
                                      <ArrowRight />
                                      <span>Update status</span>
                                    </DropdownMenuItem>
                                  </>
                                )}
                                {lead.isArchived ? (
                                  <DropdownMenuItem
                                    onClick={() => void handleRestoreLead(lead)}
                                    disabled={actionLoading}
                                  >
                                    <ArchiveRestore />
                                    <span>Restore lead</span>
                                  </DropdownMenuItem>
                                ) : (
                                  <DropdownMenuItem
                                    onClick={() => setArchivingLead(lead)}
                                  >
                                    <Archive />
                                    <span>Archive lead</span>
                                  </DropdownMenuItem>
                                )}
                              </DropdownMenuGroup>
                              <DropdownMenuSeparator />
                              <DropdownMenuGroup>
                                <DropdownMenuItem
                                  variant="destructive"
                                  onClick={() => setDeletingLead(lead)}
                                >
                                  <Trash2 />
                                  <span>Delete permanently</span>
                                </DropdownMenuItem>
                              </DropdownMenuGroup>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-border pt-4 text-sm">
              <span className="font-mono text-xs tabular-nums text-muted-foreground">
                Page {pagination.page} of {pagination.totalPages} (
                {pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => Math.max(1, p - 1));
                  }}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages || loading}
                  onClick={() => {
                    setLoading(true);
                    setPage((p) => p + 1);
                  }}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      <LeadFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        editingLead={editingLead}
        onSuccess={(saved, mode) => {
          setFeedbackMessage(
            mode === "edit"
              ? `Updated ${saved.student.fullName}.`
              : `Added new lead ${saved.student.fullName}.`
          );
          triggerReload();
        }}
      />

      <LeadStatusDialog
        lead={statusLead}
        open={Boolean(statusLead)}
        onOpenChange={(open) => {
          if (!open) setStatusLead(null);
        }}
        onSuccess={(updated) => {
          setFeedbackMessage(
            `Updated status for ${updated.student.fullName} to ${updated.status}.`
          );
          triggerReload();
        }}
      />

      <ConfirmDialog
        open={Boolean(archivingLead)}
        onOpenChange={(open) => {
          if (!open) setArchivingLead(null);
        }}
        title="Archive lead"
        description={
          archivingLead
            ? `Archive ${archivingLead.student.fullName}? Archived leads are removed from active views while preserving all follow-ups and history.`
            : "Archive this lead?"
        }
        confirmLabel="Archive lead"
        loading={actionLoading}
        onConfirm={handleConfirmArchive}
      />

      <ConfirmDialog
        open={Boolean(deletingLead)}
        onOpenChange={(open) => {
          if (!open) setDeletingLead(null);
        }}
        title="Delete lead permanently"
        description={
          deletingLead
            ? `Permanently delete ${deletingLead.student.fullName} and all associated follow-ups and activity records? This action cannot be undone.`
            : "Permanently delete this lead?"
        }
        confirmLabel="Delete permanently"
        variant="destructive"
        loading={actionLoading}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
