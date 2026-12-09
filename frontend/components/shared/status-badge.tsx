import {
  Phone,
  MessageSquare,
  Mail,
  Users,
  FileText,
  Clock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

export type FollowUpDisplayStatus =
  | "PENDING"
  | "OVERDUE"
  | "COMPLETED"
  | "CANCELLED";

export type LeadStatus =
  | "NEW"
  | "CONTACTED"
  | "INTERESTED"
  | "FOLLOW_UP"
  | "CONVERTED"
  | "LOST";

export type CommunicationMethod = "CALL" | "WHATSAPP" | "EMAIL" | "MEETING";
export type ActivityCommunicationMethod = CommunicationMethod | "NOTE";
export type PriorityLevel = "LOW" | "MEDIUM" | "HIGH";

const STATUS_STYLES = {
  info: "border-status-info-border bg-status-info-bg text-status-info-fg",
  success:
    "border-status-success-border bg-status-success-bg text-status-success-fg",
  warning:
    "border-status-warning-border bg-status-warning-bg text-status-warning-fg",
  violet:
    "border-status-violet-border bg-status-violet-bg text-status-violet-fg",
  danger: "border-status-danger-border bg-status-danger-bg text-status-danger-fg",
  muted: "border-status-muted-border bg-status-muted-bg text-status-muted-fg",
} as const;

const FOLLOWUP_STATUS_META: Record<
  FollowUpDisplayStatus,
  {
    label: string;
    tone: keyof typeof STATUS_STYLES;
    Icon: typeof Clock;
  }
> = {
  PENDING: { label: "Pending", tone: "muted", Icon: Clock },
  OVERDUE: { label: "Overdue", tone: "danger", Icon: AlertTriangle },
  COMPLETED: { label: "Completed", tone: "success", Icon: CheckCircle2 },
  CANCELLED: { label: "Cancelled", tone: "muted", Icon: XCircle },
};

const LEAD_STATUS_META: Record<
  LeadStatus,
  { label: string; tone: keyof typeof STATUS_STYLES }
> = {
  NEW: { label: "New", tone: "info" },
  CONTACTED: { label: "Contacted", tone: "muted" },
  INTERESTED: { label: "Interested", tone: "warning" },
  FOLLOW_UP: { label: "Follow-up", tone: "violet" },
  CONVERTED: { label: "Converted", tone: "success" },
  LOST: { label: "Lost", tone: "danger" },
};

const PRIORITY_META: Record<
  PriorityLevel,
  { label: string; tone: keyof typeof STATUS_STYLES }
> = {
  LOW: { label: "Low", tone: "muted" },
  MEDIUM: { label: "Medium", tone: "warning" },
  HIGH: { label: "High", tone: "danger" },
};

const METHOD_META: Record<
  ActivityCommunicationMethod,
  { label: string; Icon: typeof Phone }
> = {
  CALL: { label: "Call", Icon: Phone },
  WHATSAPP: { label: "WhatsApp", Icon: MessageSquare },
  EMAIL: { label: "Email", Icon: Mail },
  MEETING: { label: "Meeting", Icon: Users },
  NOTE: { label: "Note", Icon: FileText },
};

export function FollowUpStatusBadge({
  status,
  className,
}: {
  status: FollowUpDisplayStatus;
  className?: string;
}) {
  const meta = FOLLOWUP_STATUS_META[status];
  const Icon = meta.Icon;

  return (
    <Badge
      variant="outline"
      className={cn("font-medium", STATUS_STYLES[meta.tone], className)}
    >
      <Icon data-icon="inline-start" />
      <span>{meta.label}</span>
    </Badge>
  );
}

export function LeadStatusBadge({
  status,
  className,
}: {
  status: LeadStatus;
  className?: string;
}) {
  const meta = LEAD_STATUS_META[status];
  return (
    <Badge
      variant="outline"
      className={cn("font-medium", STATUS_STYLES[meta.tone], className)}
    >
      {meta.label}
    </Badge>
  );
}

export function PriorityBadge({
  priority,
  className,
}: {
  priority: PriorityLevel;
  className?: string;
}) {
  const meta = PRIORITY_META[priority];
  return (
    <Badge
      variant="outline"
      className={cn("font-medium", STATUS_STYLES[meta.tone], className)}
    >
      {meta.label}
    </Badge>
  );
}

export function CommunicationMethodBadge({
  method,
  className,
}: {
  method: ActivityCommunicationMethod;
  className?: string;
}) {
  const meta = METHOD_META[method];
  const Icon = meta.Icon;
  return (
    <Badge
      variant="outline"
      className={cn(
        "border-border bg-card font-normal text-foreground",
        className
      )}
    >
      <Icon data-icon="inline-start" />
      <span>{meta.label}</span>
    </Badge>
  );
}
