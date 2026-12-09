"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import { rescheduleFollowUp, type FollowUpItem } from "@/lib/followups-api";
import {
  DEFAULT_BUSINESS_TIMEZONE,
  dateTimeLocalToIsoUtc,
  getDefaultScheduleInput,
} from "@/lib/datetime";
import type { CommunicationMethod } from "@/components/shared/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

const METHOD_OPTIONS: Array<{ value: CommunicationMethod; label: string }> = [
  { value: "CALL", label: "Call" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "EMAIL", label: "Email" },
  { value: "MEETING", label: "Meeting" },
];

interface RescheduleFollowUpDialogProps {
  followUp: FollowUpItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timezone?: string;
  onSuccess: (replacement: FollowUpItem) => void;
}

function RescheduleFollowUpDialogBody({
  followUp,
  onOpenChange,
  timezone,
  onSuccess,
}: {
  followUp: FollowUpItem;
  onOpenChange: (open: boolean) => void;
  timezone: string;
  onSuccess: (replacement: FollowUpItem) => void;
}) {
  const [scheduledLocal, setScheduledLocal] = useState(() =>
    getDefaultScheduleInput(timezone)
  );
  const [method, setMethod] = useState<CommunicationMethod>(
    followUp.communicationMethod
  );
  const [purpose, setPurpose] = useState(followUp.purpose);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors: Record<string, string> = {};
    const isoUtc = dateTimeLocalToIsoUtc(scheduledLocal, timezone);
    if (!isoUtc) {
      nextErrors.scheduledAt = "Enter a valid rescheduled date and time.";
    }
    if (!purpose.trim()) {
      nextErrors.purpose = "Purpose cannot be empty.";
    }

    if (Object.keys(nextErrors).length > 0 || !isoUtc) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setSubmitting(true);

    try {
      const replacement = await rescheduleFollowUp(followUp.id, {
        scheduledAt: isoUtc,
        communicationMethod: method,
        purpose: purpose.trim(),
        reason: reason.trim() || undefined,
      });
      onSuccess(replacement);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError("Unable to reschedule follow-up. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Reschedule follow-up</DialogTitle>
        <DialogDescription>
          Creates a replacement follow-up and preserves the original task in
          the lead&apos;s audit history.
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
        {formError && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{formError}</AlertDescription>
          </Alert>
        )}

        <FieldGroup>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={Boolean(fieldErrors.scheduledAt) || undefined}>
              <FieldLabel htmlFor="reschedule-at">
                New date &amp; time ({timezone})
              </FieldLabel>
              <Input
                id="reschedule-at"
                type="datetime-local"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                disabled={submitting}
                className="font-mono tabular-nums"
                aria-invalid={Boolean(fieldErrors.scheduledAt) || undefined}
                required
              />
              {fieldErrors.scheduledAt && (
                <FieldError>{fieldErrors.scheduledAt}</FieldError>
              )}
            </Field>

            <Field>
              <FieldLabel htmlFor="reschedule-method">Method</FieldLabel>
              <Select
                value={method}
                items={METHOD_OPTIONS}
                onValueChange={(value) =>
                  setMethod((value as CommunicationMethod) ?? "CALL")
                }
                disabled={submitting}
              >
                <SelectTrigger id="reschedule-method" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {METHOD_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <Field data-invalid={Boolean(fieldErrors.purpose) || undefined}>
            <FieldLabel htmlFor="reschedule-purpose">Purpose</FieldLabel>
            <Textarea
              id="reschedule-purpose"
              rows={2}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              disabled={submitting}
              aria-invalid={Boolean(fieldErrors.purpose) || undefined}
              required
            />
            {fieldErrors.purpose && (
              <FieldError>{fieldErrors.purpose}</FieldError>
            )}
          </Field>

          <Field>
            <FieldLabel htmlFor="reschedule-reason">
              Reason for rescheduling (optional)
            </FieldLabel>
            <Input
              id="reschedule-reason"
              placeholder="Student asked to call after school hours"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={submitting}
            />
          </Field>
        </FieldGroup>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            {submitting && (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            )}
            Reschedule follow-up
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function RescheduleFollowUpDialog({
  followUp,
  open,
  onOpenChange,
  timezone = DEFAULT_BUSINESS_TIMEZONE,
  onSuccess,
}: RescheduleFollowUpDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && followUp && (
        <RescheduleFollowUpDialogBody
          key={followUp.id}
          followUp={followUp}
          onOpenChange={onOpenChange}
          timezone={timezone}
          onSuccess={onSuccess}
        />
      )}
    </Dialog>
  );
}
