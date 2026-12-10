import { apiFetch, ApiError } from "@/lib/api";
import type {
  ActivityCommunicationMethod,
  CommunicationMethod,
  FollowUpDisplayStatus,
  LeadStatus,
  PriorityLevel,
} from "@/components/shared/status-badge";

export type LearningMode = "ONLINE" | "OFFLINE" | "HYBRID";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CourseOption {
  id: string;
  name: string;
  slug: string;
  fee: { amount: number; currency: string } | null;
}

export interface SourceOption {
  id: string;
  name: string;
  slug: string;
}

export interface LeadDuplicateMatch {
  id: string;
  fullName: string;
  mobile: string;
  courseName: string;
  status: LeadStatus;
  isArchived: boolean;
  createdAt: string | null;
}

export interface LeadNextFollowUp {
  id: string;
  scheduledAt: string;
  communicationMethod: CommunicationMethod;
  purpose: string;
  displayStatus: "PENDING" | "OVERDUE";
  isOverdue: boolean;
}

export interface LeadSummary {
  id: string;
  student: {
    fullName: string;
    mobile: string;
    alternateMobile: string | null;
    email: string | null;
    location: string | null;
    educationLevel: string | null;
    guardian: {
      name: string | null;
      mobile: string | null;
    };
  };
  course: {
    courseId: string | null;
    nameSnapshot: string;
  };
  source: {
    sourceId: string | null;
    nameSnapshot: string;
  };
  learningPreference: {
    mode: LearningMode | null;
    preferredBatch: string | null;
  };
  expectedBudget: number | null;
  remarks: string | null;
  status: LeadStatus;
  priority: PriorityLevel;
  admission: {
    admissionDate: string | null;
    enrolledCourseName: string | null;
    finalFee: number | null;
  } | null;
  loss: {
    reason: string | null;
    remarks: string | null;
  } | null;
  convertedAt: string | null;
  lostAt: string | null;
  lastContactedAt: string | null;
  isArchived: boolean;
  archivedAt: string | null;
  isEligibleForFollowUp: boolean;
  nextFollowUp: LeadNextFollowUp | null;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface LeadMutationPayload {
  fullName: string;
  mobile: string;
  courseId: string;
  sourceId: string;
  priority?: PriorityLevel;
  alternateMobile?: string | null;
  email?: string | null;
  location?: string | null;
  educationLevel?: string | null;
  guardianName?: string | null;
  guardianMobile?: string | null;
  learningMode?: LearningMode | null;
  preferredBatch?: string | null;
  expectedBudget?: number | null;
  remarks?: string | null;
  confirmDuplicate?: boolean;
  duplicateReason?: string;
}

export type FollowUpView =
  | "overdue"
  | "today"
  | "upcoming"
  | "completed"
  | "cancelled"
  | "all";

export interface FollowUpLeadRef {
  id: string;
  fullName: string;
  mobile: string;
  courseName: string;
  status: LeadStatus;
  isArchived: boolean;
}

export interface FollowUpItem {
  id: string;
  leadId: string;
  lead: FollowUpLeadRef | null;
  scheduledAt: string;
  communicationMethod: CommunicationMethod;
  purpose: string;
  status: "PENDING" | "COMPLETED" | "CANCELLED";
  displayStatus: FollowUpDisplayStatus;
  isOverdue: boolean;
  completedAt: string | null;
  outcome: string | null;
  completionRemarks: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  rescheduledFrom: string | null;
  rescheduledTo: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface FollowUpCounts {
  overdue: number;
  today: number;
  upcoming: number;
  completed: number;
  cancelled: number;
}

export interface FollowUpListResponse {
  items: FollowUpItem[];
  pagination: PaginationMeta;
  counts: FollowUpCounts;
  timezone: string;
}

export interface ActivityItem {
  id: string;
  leadId: string;
  type: string;
  isSystemEvent: boolean;
  description: string;
  communicationMethod: ActivityCommunicationMethod | null;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  followUpId: string | null;
  metadata: Record<string, unknown> | null;
  actor: {
    id: string | null;
    name: string;
  };
  createdAt: string;
}

export type DashboardPeriod = "today" | "7d" | "30d" | "this_month" | "all";

export interface DashboardSummary {
  timezone: string;
  period: {
    key: DashboardPeriod;
    label: string;
    fromDate: string | null;
    toDate: string | null;
  };
  lifetime: {
    totalActive: number;
    totalArchived: number;
    byStatus: Record<LeadStatus, number>;
    conversion: {
      convertedCount: number;
      lostCount: number;
      openCount: number;
      conversionRate: number;
      lossRate: number;
      decidedConversionRate: number;
    };
  };
  followUps: {
    pending: number;
    overdue: number;
    dueToday: number;
    upcoming: number;
    completed: number;
    attentionQueue: Array<{
      id: string;
      leadId: string;
      leadName: string;
      leadMobile: string;
      courseName: string;
      scheduledAt: string;
      communicationMethod: CommunicationMethod;
      purpose: string;
      isOverdue: boolean;
    }>;
  };
  periodSummary: {
    leadsCreated: number;
    admissions: number;
    sourceBreakdown: Array<{
      sourceId: string | null;
      name: string;
      totalLeads: number;
      convertedLeads: number;
      lostLeads: number;
      interestedLeads: number;
      conversionRate: number;
    }>;
    courseBreakdown: Array<{
      courseId: string | null;
      name: string;
      totalLeads: number;
      convertedLeads: number;
      conversionRate: number;
    }>;
    dailyTrend: Array<{
      date: string;
      totalLeads: number;
      convertedLeads: number;
    }>;
  };
  recentActivities: Array<{
    id: string;
    leadId: string;
    leadName: string;
    type: string;
    description: string;
    createdAt: string;
  }>;
}

export async function fetchDashboardSummary(
  period: DashboardPeriod = "30d"
): Promise<DashboardSummary> {
  const qs = new URLSearchParams({ period });
  const res = await apiFetch<DashboardSummary>(
    `/api/v1/dashboard?${qs.toString()}`,
    { cache: "no-store" }
  );
  if (!res.data) {
    throw new ApiError("Invalid dashboard response", 500);
  }
  return res.data;
}

export async function fetchLeadOptions(): Promise<{
  courses: CourseOption[];
  sources: SourceOption[];
}> {
  const res = await apiFetch<{
    courses: CourseOption[];
    sources: SourceOption[];
  }>("/api/v1/leads/options", { cache: "no-store" });
  if (!res.data) {
    throw new ApiError("Invalid lead options response", 500);
  }
  return res.data;
}

export async function checkLeadDuplicates(
  mobile: string,
  excludeId?: string
): Promise<LeadDuplicateMatch[]> {
  const qs = new URLSearchParams({ mobile });
  if (excludeId) qs.set("excludeId", excludeId);
  const res = await apiFetch<{ duplicates: LeadDuplicateMatch[] }>(
    `/api/v1/leads/duplicates?${qs.toString()}`,
    { cache: "no-store" }
  );
  return res.data?.duplicates ?? [];
}

export async function fetchLeads(params?: {
  search?: string;
  status?: LeadStatus | "";
  priority?: PriorityLevel | "";
  courseId?: string;
  sourceId?: string;
  learningMode?: LearningMode | "";
  archived?: "active" | "archived" | "all";
  eligibleOnly?: boolean;
  includeArchived?: boolean;
  createdFrom?: string;
  createdTo?: string;
  sort?: "createdAt_desc" | "createdAt_asc" | "updatedAt_desc" | "name_asc";
  page?: number;
  limit?: number;
}): Promise<{ items: LeadSummary[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.search) qs.set("search", params.search);
  if (params?.status) qs.set("status", params.status);
  if (params?.priority) qs.set("priority", params.priority);
  if (params?.courseId) qs.set("courseId", params.courseId);
  if (params?.sourceId) qs.set("sourceId", params.sourceId);
  if (params?.learningMode) qs.set("learningMode", params.learningMode);
  if (params?.archived) qs.set("archived", params.archived);
  if (params?.eligibleOnly) qs.set("eligibleOnly", "true");
  if (params?.includeArchived) qs.set("includeArchived", "true");
  if (params?.createdFrom) qs.set("createdFrom", params.createdFrom);
  if (params?.createdTo) qs.set("createdTo", params.createdTo);
  if (params?.sort) qs.set("sort", params.sort);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));

  const query = qs.toString();
  const res = await apiFetch<{
    items: LeadSummary[];
    pagination: PaginationMeta;
  }>(`/api/v1/leads${query ? `?${query}` : ""}`, { cache: "no-store" });

  if (!res.data) {
    throw new ApiError("Invalid leads response", 500);
  }
  return res.data;
}

export async function fetchLeadById(leadId: string): Promise<LeadSummary> {
  const res = await apiFetch<{ lead: LeadSummary }>(
    `/api/v1/leads/${encodeURIComponent(leadId)}`,
    { cache: "no-store" }
  );
  if (!res.data?.lead) {
    throw new ApiError("Invalid lead response", 500);
  }
  return res.data.lead;
}

export async function createLead(
  input: LeadMutationPayload
): Promise<LeadSummary> {
  const res = await apiFetch<{ lead: LeadSummary }>("/api/v1/leads", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!res.data?.lead) {
    throw new ApiError("Invalid lead response", 500);
  }
  return res.data.lead;
}

export async function updateLead(
  leadId: string,
  input: Partial<LeadMutationPayload>
): Promise<LeadSummary> {
  const res = await apiFetch<{ lead: LeadSummary }>(
    `/api/v1/leads/${encodeURIComponent(leadId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
  if (!res.data?.lead) {
    throw new ApiError("Invalid lead response", 500);
  }
  return res.data.lead;
}

export async function changeLeadStatus(
  leadId: string,
  input: {
    status: LeadStatus;
    reopenReason?: string;
    note?: string;
    admissionDate?: string;
    enrolledCourseName?: string;
    finalFee?: number | null;
    lossReason?: string;
    lossRemarks?: string;
  }
): Promise<LeadSummary> {
  const res = await apiFetch<{ lead: LeadSummary }>(
    `/api/v1/leads/${encodeURIComponent(leadId)}/status`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
  if (!res.data?.lead) {
    throw new ApiError("Invalid lead status response", 500);
  }
  return res.data.lead;
}

export async function archiveLead(leadId: string): Promise<LeadSummary> {
  const res = await apiFetch<{ lead: LeadSummary }>(
    `/api/v1/leads/${encodeURIComponent(leadId)}/archive`,
    { method: "POST" }
  );
  if (!res.data?.lead) {
    throw new ApiError("Invalid lead archive response", 500);
  }
  return res.data.lead;
}

export async function restoreLead(leadId: string): Promise<LeadSummary> {
  const res = await apiFetch<{ lead: LeadSummary }>(
    `/api/v1/leads/${encodeURIComponent(leadId)}/restore`,
    { method: "POST" }
  );
  if (!res.data?.lead) {
    throw new ApiError("Invalid lead restore response", 500);
  }
  return res.data.lead;
}

export async function deleteLead(leadId: string): Promise<void> {
  await apiFetch<null>(`/api/v1/leads/${encodeURIComponent(leadId)}`, {
    method: "DELETE",
  });
}

export async function fetchFollowUps(params?: {
  view?: FollowUpView;
  method?: CommunicationMethod | "";
  leadId?: string;
  search?: string;
  page?: number;
  limit?: number;
  sort?: "scheduledAt_asc" | "scheduledAt_desc" | "updatedAt_desc";
}): Promise<FollowUpListResponse> {
  const qs = new URLSearchParams();
  if (params?.view) qs.set("view", params.view);
  if (params?.method) qs.set("method", params.method);
  if (params?.leadId) qs.set("leadId", params.leadId);
  if (params?.search) qs.set("search", params.search);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.sort) qs.set("sort", params.sort);

  const query = qs.toString();
  const res = await apiFetch<FollowUpListResponse>(
    `/api/v1/followups${query ? `?${query}` : ""}`,
    { cache: "no-store" }
  );
  if (!res.data) {
    throw new ApiError("Invalid follow-ups response", 500);
  }
  return res.data;
}

export async function createFollowUp(input: {
  leadId: string;
  scheduledAt: string;
  communicationMethod: CommunicationMethod;
  purpose: string;
}): Promise<FollowUpItem> {
  const res = await apiFetch<{ followUp: FollowUpItem }>("/api/v1/followups", {
    method: "POST",
    body: JSON.stringify(input),
  });
  if (!res.data?.followUp) {
    throw new ApiError("Invalid follow-up response", 500);
  }
  return res.data.followUp;
}

export async function updateFollowUp(
  id: string,
  input: {
    scheduledAt?: string;
    communicationMethod?: CommunicationMethod;
    purpose?: string;
  }
): Promise<FollowUpItem> {
  const res = await apiFetch<{ followUp: FollowUpItem }>(
    `/api/v1/followups/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
  if (!res.data?.followUp) {
    throw new ApiError("Invalid follow-up response", 500);
  }
  return res.data.followUp;
}

export async function completeFollowUp(
  id: string,
  input: {
    outcome: string;
    completionRemarks?: string;
  }
): Promise<FollowUpItem> {
  const res = await apiFetch<{ followUp: FollowUpItem }>(
    `/api/v1/followups/${encodeURIComponent(id)}/complete`,
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
  if (!res.data?.followUp) {
    throw new ApiError("Invalid follow-up response", 500);
  }
  return res.data.followUp;
}

export async function rescheduleFollowUp(
  id: string,
  input: {
    scheduledAt: string;
    communicationMethod?: CommunicationMethod;
    purpose?: string;
    reason?: string;
  }
): Promise<FollowUpItem> {
  const res = await apiFetch<{ followUp: FollowUpItem }>(
    `/api/v1/followups/${encodeURIComponent(id)}/reschedule`,
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
  if (!res.data?.followUp) {
    throw new ApiError("Invalid follow-up response", 500);
  }
  return res.data.followUp;
}

export async function cancelFollowUp(
  id: string,
  input?: { reason?: string }
): Promise<FollowUpItem> {
  const res = await apiFetch<{ followUp: FollowUpItem }>(
    `/api/v1/followups/${encodeURIComponent(id)}/cancel`,
    {
      method: "POST",
      body: JSON.stringify(input ?? {}),
    }
  );
  if (!res.data?.followUp) {
    throw new ApiError("Invalid follow-up response", 500);
  }
  return res.data.followUp;
}

export async function fetchLeadActivities(
  leadId: string,
  params?: { page?: number; limit?: number; order?: "asc" | "desc" }
): Promise<{ items: ActivityItem[]; pagination: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.order) qs.set("order", params.order);

  const query = qs.toString();
  const res = await apiFetch<{
    items: ActivityItem[];
    pagination: PaginationMeta;
  }>(
    `/api/v1/leads/${encodeURIComponent(leadId)}/activities${
      query ? `?${query}` : ""
    }`,
    { cache: "no-store" }
  );
  if (!res.data) {
    throw new ApiError("Invalid activities response", 500);
  }
  return res.data;
}

export async function recordManualActivity(
  leadId: string,
  input: {
    type: ActivityCommunicationMethod;
    description: string;
  }
): Promise<ActivityItem> {
  const res = await apiFetch<{ activity: ActivityItem }>(
    `/api/v1/leads/${encodeURIComponent(leadId)}/activities`,
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
  if (!res.data?.activity) {
    throw new ApiError("Invalid activity response", 500);
  }
  return res.data.activity;
}
