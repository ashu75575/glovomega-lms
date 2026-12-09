"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import { changeLeadStatus, type LeadSummary } from "@/lib/followups-api";
import type { LeadStatus } from "@/components/shared/status-badge";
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
  FieldDescription,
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

const STATUS_OPTIONS: Array<{ value: LeadStatus; label: string }> = [
  { value: "NEW", label: "New" },
  { value: "CONTACTED", label: "Contacted" },
  { value: "INTERESTED", label: "Interested" },
  { value: "FOLLOW_UP", label: "Follow-up" },
  { value: "CONVERTED", label: "Converted" },
  { value: "LOST", label: "Lost" },
];

interface LeadStatusDialogProps {
  lead: LeadSummary | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (updated: LeadSummary) => void;
}

function LeadStatusDialogBody({
  lead,
  onOpenChange,
  onSuccess,
}: {
  lead: LeadSummary;
  onOpenChange: (open: boolean) => void;
  onSuccess: (updated: LeadSummary) => void;
}) {
  const wasTerminal =
    lead.status === "CONVERTED" || lead.status === "LOST";

  const defaultNextStatus: LeadStatus =
    lead.status === "NEW"
      ? "CONTACTED"
      : lead.status === "CONTACTED"
        ? "INTERESTED"
        : lead.status === "INTERESTED"
          ? "FOLLOW_UP"
          : lead.status;

  const [nextStatus, setNextStatus] = useState<LeadStatus>(defaultNextStatus);
  const [reopenReason, setReopenReason] = useState("");
  const [note, setNote] = useState("");

  const [admissionDate, setAdmissionDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [enrolledCourseName, setEnrolledCourseName] = useState(
    lead.course.nameSnapshot
  );
  const [finalFee, setFinalFee] = useState("");

  const [lossReason, setLossReason] = useState("");
  const [lossRemarks, setLossRemarks] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextErrors: Record<string, string> = {};
    if (nextStatus === lead.status) {
      nextErrors.status = "Select a different status to update.";
    }
    if (wasTerminal && nextStatus !== lead.status && !reopenReason.trim()) {
      nextErrors.reopenReason =
        "Provide a reason for reopening a converted or lost lead.";
    }
    if (nextStatus === "CONVERTED") {
      if (!admissionDate.trim()) {
        nextErrors.admissionDate = "Admission date is required.";
      }
      if (!enrolledCourseName.trim()) {
        nextErrors.enrolledCourseName = "Enrolled course is required.";
      }
      if (finalFee.trim()) {
        const feeNum = Number(finalFee);
        if (!Number.isFinite(feeNum) || feeNum < 0) {
          nextErrors.finalFee = "Final fee must be 0 or greater.";
        }
      }
    }
    if (nextStatus === "LOST" && !lossReason.trim()) {
      nextErrors.lossReason = "Loss reason is required.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const updated = await changeLeadStatus(lead.id, {
        status: nextStatus,
        reopenReason: wasTerminal ? reopenReason.trim() : undefined,
        note: note.trim() || undefined,
        admissionDate:
          nextStatus === "CONVERTED"
            ? new Date(`${admissionDate}T00:00:00.000Z`).toISOString()
            : undefined,
        enrolledCourseName:
          nextStatus === "CONVERTED" ? enrolledCourseName.trim() : undefined,
        finalFee:
          nextStatus === "CONVERTED" && finalFee.trim()
            ? Number(finalFee)
            : null,
        lossReason: nextStatus === "LOST" ? lossReason.trim() : undefined,
        lossRemarks:
          nextStatus === "LOST" ? lossRemarks.trim() || undefined : undefined,
      });
      onSuccess(updated);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
        const mapped: Record<string, string> = {};
        for (const item of err.errors) {
          if (item.field) mapped[item.field] = item.message;
        }
        setFieldErrors(mapped);
      } else {
        setFormError("Unable to update lead status. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>Update lead status</DialogTitle>
        <DialogDescription>
          Change status for {lead.student.fullName}. Every status transition is
          recorded in the activity timeline.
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
          <Field data-invalid={Boolean(fieldErrors.status) || undefined}>
            <FieldLabel htmlFor="lead-status-select">New status</FieldLabel>
            <Select
              value={nextStatus}
              items={STATUS_OPTIONS}
              onValueChange={(value) =>
                setNextStatus((value as LeadStatus) ?? lead.status)
              }
              disabled={submitting}
            >
              <SelectTrigger
                id="lead-status-select"
                className="w-full"
                aria-invalid={Boolean(fieldErrors.status) || undefined}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {STATUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
            {fieldErrors.status && <FieldError>{fieldErrors.status}</FieldError>}
          </Field>

          {wasTerminal && nextStatus !== lead.status && (
            <Field
              data-invalid={Boolean(fieldErrors.reopenReason) || undefined}
            >
              <FieldLabel htmlFor="lead-reopen-reason">
                Reopen reason *
              </FieldLabel>
              <Input
                id="lead-reopen-reason"
                placeholder="Student requested a different batch"
                value={reopenReason}
                onChange={(e) => setReopenReason(e.target.value)}
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.reopenReason) || undefined}
                required
              />
              {fieldErrors.reopenReason && (
                <FieldError>{fieldErrors.reopenReason}</FieldError>
              )}
            </Field>
          )}

          {nextStatus === "CONVERTED" && (
            <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/25 p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  data-invalid={
                    Boolean(fieldErrors.admissionDate) || undefined
                  }
                >
                  <FieldLabel htmlFor="lead-admission-date">
                    Admission date *
                  </FieldLabel>
                  <Input
                    id="lead-admission-date"
                    type="date"
                    value={admissionDate}
                    onChange={(e) => setAdmissionDate(e.target.value)}
                    disabled={submitting}
                    className="font-mono tabular-nums"
                    aria-invalid={
                      Boolean(fieldErrors.admissionDate) || undefined
                    }
                    required
                  />
                  {fieldErrors.admissionDate && (
                    <FieldError>{fieldErrors.admissionDate}</FieldError>
                  )}
                </Field>

                <Field
                  data-invalid={Boolean(fieldErrors.finalFee) || undefined}
                >
                  <FieldLabel htmlFor="lead-final-fee">
                    Final fee (INR, optional)
                  </FieldLabel>
                  <Input
                    id="lead-final-fee"
                    type="number"
                    min={0}
                    step="1"
                    value={finalFee}
                    onChange={(e) => setFinalFee(e.target.value)}
                    disabled={submitting}
                    className="font-mono tabular-nums"
                  />
                  {fieldErrors.finalFee && (
                    <FieldError>{fieldErrors.finalFee}</FieldError>
                  )}
                </Field>
              </div>

              <Field
                data-invalid={
                  Boolean(fieldErrors.enrolledCourseName) || undefined
                }
              >
                <FieldLabel htmlFor="lead-enrolled-course">
                  Enrolled course *
                </FieldLabel>
                <Input
                  id="lead-enrolled-course"
                  value={enrolledCourseName}
                  onChange={(e) => setEnrolledCourseName(e.target.value)}
                  disabled={submitting}
                  aria-invalid={
                    Boolean(fieldErrors.enrolledCourseName) || undefined
                  }
                  required
                />
                {fieldErrors.enrolledCourseName && (
                  <FieldError>{fieldErrors.enrolledCourseName}</FieldError>
                )}
              </Field>

              <FieldDescription>
                Converting a lead automatically resolves any pending follow-ups
                and logs audit entries.
              </FieldDescription>
            </div>
          )}

          {nextStatus === "LOST" && (
            <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/25 p-4">
              <Field
                data-invalid={Boolean(fieldErrors.lossReason) || undefined}
              >
                <FieldLabel htmlFor="lead-loss-reason">
                  Loss reason *
                </FieldLabel>
                <Input
                  id="lead-loss-reason"
                  placeholder="Joined another institute / Fee mismatch"
                  value={lossReason}
                  onChange={(e) => setLossReason(e.target.value)}
                  disabled={submitting}
                  aria-invalid={Boolean(fieldErrors.lossReason) || undefined}
                  required
                />
                {fieldErrors.lossReason && (
                  <FieldError>{fieldErrors.lossReason}</FieldError>
                )}
              </Field>

              <Field>
                <FieldLabel htmlFor="lead-loss-remarks">
                  Additional remarks (optional)
                </FieldLabel>
                <Textarea
                  id="lead-loss-remarks"
                  rows={2}
                  value={lossRemarks}
                  onChange={(e) => setLossRemarks(e.target.value)}
                  disabled={submitting}
                />
              </Field>

              <FieldDescription>
                Marking a lead lost automatically resolves any pending
                follow-ups.
              </FieldDescription>
            </div>
          )}

          {nextStatus !== "CONVERTED" && nextStatus !== "LOST" && (
            <Field>
              <FieldLabel htmlFor="lead-status-note">
                Transition note (optional)
              </FieldLabel>
              <Input
                id="lead-status-note"
                placeholder="Context for this status update"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={submitting}
              />
            </Field>
          )}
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
          <Button
            type="submit"
            disabled={submitting || nextStatus === lead.status}
          >
            {submitting && (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            )}
            Update status
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function LeadStatusDialog({
  lead,
  open,
  onOpenChange,
  onSuccess,
}: LeadStatusDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && lead && (
        <LeadStatusDialogBody
          key={`${lead.id}-${lead.status}`}
          lead={lead}
          onOpenChange={onOpenChange}
          onSuccess={onSuccess}
        />
      )}
    </Dialog>
  );
}
