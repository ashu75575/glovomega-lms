"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, History, Loader2, Send } from "lucide-react";
import { ApiError } from "@/lib/api";
import {
  recordManualActivity,
  type ActivityItem,
} from "@/lib/followups-api";
import {
  DEFAULT_BUSINESS_TIMEZONE,
  formatDateTimeInZone,
} from "@/lib/datetime";
import {
  CommunicationMethodBadge,
  type ActivityCommunicationMethod,
} from "@/components/shared/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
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
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";

const MANUAL_OPTIONS: Array<{
  value: ActivityCommunicationMethod;
  label: string;
}> = [
  { value: "CALL", label: "Call" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "EMAIL", label: "Email" },
  { value: "MEETING", label: "Meeting" },
  { value: "NOTE", label: "Note" },
];

const SYSTEM_EVENT_LABELS: Record<string, string> = {
  LEAD_CREATED: "Lead created",
  FOLLOW_UP_SCHEDULED: "Follow-up scheduled",
  FOLLOW_UP_UPDATED: "Follow-up updated",
  FOLLOW_UP_COMPLETED: "Follow-up completed",
  FOLLOW_UP_RESCHEDULED: "Follow-up rescheduled",
  FOLLOW_UP_CANCELLED: "Follow-up cancelled",
};

interface ActivityTimelineSectionProps {
  leadId: string;
  activities: ActivityItem[];
  loading: boolean;
  errorMessage: string | null;
  timezone?: string;
  onRetry: () => void;
  onActivityCreated: (activity: ActivityItem) => void;
}

export function ActivityTimelineSection({
  leadId,
  activities,
  loading,
  errorMessage,
  timezone = DEFAULT_BUSINESS_TIMEZONE,
  onRetry,
  onActivityCreated,
}: ActivityTimelineSectionProps) {
  const [type, setType] = useState<ActivityCommunicationMethod>("CALL");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [descriptionError, setDescriptionError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitError(null);
    setSuccessMessage(null);

    const trimmed = description.trim();
    if (!trimmed) {
      setDescriptionError("Enter a short summary of the communication or note.");
      return;
    }

    setDescriptionError(null);
    setSubmitting(true);

    try {
      const created = await recordManualActivity(leadId, {
        type,
        description: trimmed,
      });
      setDescription("");
      setSuccessMessage("Communication activity recorded.");
      onActivityCreated(created);
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError("Unable to record activity. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">
            Record communication
          </CardTitle>
          <CardDescription>
            Log a manual call, WhatsApp conversation, email, meeting, or note.
            Saved entries are append-only.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
            noValidate
          >
            {submitError && (
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            )}

            {successMessage && (
              <Alert>
                <AlertDescription>{successMessage}</AlertDescription>
              </Alert>
            )}

            <FieldGroup>
              <div className="grid gap-4 sm:grid-cols-3">
                <Field>
                  <FieldLabel htmlFor="activity-type">Channel</FieldLabel>
                  <Select
                    value={type}
                    onValueChange={(value) =>
                      setType(
                        (value as ActivityCommunicationMethod) ?? "CALL"
                      )
                    }
                    disabled={submitting}
                  >
                    <SelectTrigger id="activity-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {MANUAL_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>

                <Field
                  className="sm:col-span-2"
                  data-invalid={Boolean(descriptionError) || undefined}
                >
                  <FieldLabel htmlFor="activity-description">
                    Interaction summary
                  </FieldLabel>
                  <Textarea
                    id="activity-description"
                    rows={2}
                    placeholder="Summarise what was discussed and any next step"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={submitting}
                    aria-invalid={Boolean(descriptionError) || undefined}
                    required
                  />
                  {descriptionError && (
                    <FieldError>{descriptionError}</FieldError>
                  )}
                </Field>
              </div>
            </FieldGroup>

            <div className="flex justify-end">
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="animate-spin" data-icon="inline-start" />
                ) : (
                  <Send data-icon="inline-start" />
                )}
                Record activity
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base font-medium">
            Activity timeline
          </CardTitle>
          <CardDescription>
            Chronological record of communications and follow-up events (
            {timezone}).
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex flex-col gap-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : errorMessage ? (
            <div className="flex flex-col gap-3">
              <Alert variant="destructive">
                <AlertCircle />
                <AlertDescription>{errorMessage}</AlertDescription>
              </Alert>
              <div>
                <Button variant="outline" size="sm" onClick={onRetry}>
                  Retry
                </Button>
              </div>
            </div>
          ) : activities.length === 0 ? (
            <Empty className="border border-border py-8">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <History />
                </EmptyMedia>
                <EmptyTitle>No activity recorded yet</EmptyTitle>
                <EmptyDescription>
                  Communication notes and follow-up changes for this lead will
                  appear here.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <ol className="flex flex-col divide-y divide-border">
              {activities.map((item) => {
                const methodToShow =
                  item.communicationMethod ??
                  (!item.isSystemEvent
                    ? (item.type as ActivityCommunicationMethod)
                    : null);
                const eventLabel =
                  SYSTEM_EVENT_LABELS[item.type] ?? item.type;

                return (
                  <li key={item.id} className="flex flex-col gap-1.5 py-3.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        {methodToShow ? (
                          <CommunicationMethodBadge method={methodToShow} />
                        ) : null}
                        {item.isSystemEvent && (
                          <Badge variant="secondary" className="font-normal">
                            {eventLabel}
                          </Badge>
                        )}
                        <span className="text-xs text-muted-foreground">
                          by {item.actor.name}
                        </span>
                      </div>
                      <time
                        dateTime={item.createdAt}
                        className="font-mono text-xs tabular-nums text-muted-foreground"
                      >
                        {formatDateTimeInZone(item.createdAt, timezone)}
                      </time>
                    </div>
                    <p className="text-sm text-foreground">{item.description}</p>
                    {item.type === "FOLLOW_UP_RESCHEDULED" &&
                      typeof item.previousValue?.scheduledAt === "string" &&
                      typeof item.newValue?.scheduledAt === "string" && (
                        <p className="font-mono text-xs tabular-nums text-muted-foreground">
                          {formatDateTimeInZone(
                            item.previousValue.scheduledAt,
                            timezone
                          )}{" "}
                          →{" "}
                          {formatDateTimeInZone(
                            item.newValue.scheduledAt,
                            timezone
                          )}
                        </p>
                      )}
                  </li>
                );
              })}
            </ol>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
