"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import {
  createFollowUp,
  fetchLeads,
  updateFollowUp,
  type FollowUpItem,
  type LeadSummary,
} from "@/lib/followups-api";
import {
  DEFAULT_BUSINESS_TIMEZONE,
  dateTimeLocalToIsoUtc,
  getDefaultScheduleInput,
  toDateTimeLocalInput,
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

const METHOD_OPTIONS: Array<{ value: CommunicationMethod; label: string }> = [
  { value: "CALL", label: "Call" },
  { value: "WHATSAPP", label: "WhatsApp" },
  { value: "EMAIL", label: "Email" },
  { value: "MEETING", label: "Meeting" },
];

interface ScheduleFollowUpDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingFollowUp?: FollowUpItem | null;
  preselectedLead?: { id: string; fullName: string; mobile: string } | null;
  timezone?: string;
  onSuccess: (followUp: FollowUpItem, mode: "create" | "edit") => void;
}

function ScheduleFollowUpDialogBody({
  onOpenChange,
  editingFollowUp,
  preselectedLead,
  timezone,
  onSuccess,
}: Omit<ScheduleFollowUpDialogProps, "open">) {
  const isEditMode = Boolean(editingFollowUp);
  const needsLeadLookup = !isEditMode && !preselectedLead;

  const [leads, setLeads] = useState<LeadSummary[]>([]);
  const [loadingLeads, setLoadingLeads] = useState(needsLeadLookup);

  const [leadId, setLeadId] = useState(
    editingFollowUp?.leadId ?? preselectedLead?.id ?? ""
  );
  const [scheduledLocal, setScheduledLocal] = useState(() =>
    editingFollowUp
      ? toDateTimeLocalInput(editingFollowUp.scheduledAt, timezone)
      : getDefaultScheduleInput(timezone)
  );
  const [method, setMethod] = useState<CommunicationMethod>(
    editingFollowUp?.communicationMethod ?? "CALL"
  );
  const [purpose, setPurpose] = useState(editingFollowUp?.purpose ?? "");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!needsLeadLookup) return;

    let active = true;
    fetchLeads({ eligibleOnly: true, limit: 100 })
      .then((data) => {
        if (!active) return;
        setLeads(data.items);
        setLeadId((current) =>
          current || data.items.length === 0 ? current : data.items[0].id
        );
      })
      .catch((err) => {
        if (!active) return;
        setFormError(
          err instanceof Error
            ? err.message
            : "Could not load eligible leads."
        );
      })
      .finally(() => {
        if (active) setLoadingLeads(false);
      });

    return () => {
      active = false;
    };
  }, [needsLeadLookup]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextErrors: Record<string, string> = {};
    if (!isEditMode && !leadId) {
      nextErrors.leadId = "Select a student lead.";
    }

    const isoUtc = dateTimeLocalToIsoUtc(scheduledLocal, timezone);
    if (!isoUtc) {
      nextErrors.scheduledAt = "Enter a valid scheduled date and time.";
    }

    const trimmedPurpose = purpose.trim();
    if (!trimmedPurpose) {
      nextErrors.purpose = "Enter the purpose for this follow-up.";
    }

    if (Object.keys(nextErrors).length > 0 || !isoUtc) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      if (editingFollowUp) {
        const updated = await updateFollowUp(editingFollowUp.id, {
          scheduledAt: isoUtc,
          communicationMethod: method,
          purpose: trimmedPurpose,
        });
        onSuccess(updated, "edit");
      } else {
        const created = await createFollowUp({
          leadId,
          scheduledAt: isoUtc,
          communicationMethod: method,
          purpose: trimmedPurpose,
        });
        onSuccess(created, "create");
      }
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
        setFormError("Unable to save follow-up. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const lockedLeadDisplay = editingFollowUp?.lead
    ? `${editingFollowUp.lead.fullName} (${editingFollowUp.lead.mobile})`
    : preselectedLead
      ? `${preselectedLead.fullName} (${preselectedLead.mobile})`
      : null;

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
      <DialogHeader>
        <DialogTitle>
          {isEditMode ? "Edit follow-up" : "Schedule follow-up"}
        </DialogTitle>
        <DialogDescription>
          {isEditMode
            ? "Update the scheduled time, method, or purpose for this pending follow-up."
            : "Set a future communication task for an active student lead without altering lead status."}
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
          <Field data-invalid={Boolean(fieldErrors.leadId) || undefined}>
            <FieldLabel htmlFor="followup-lead">Student lead</FieldLabel>
            {lockedLeadDisplay ? (
              <Input
                id="followup-lead"
                value={lockedLeadDisplay}
                disabled
                readOnly
              />
            ) : (
              <Select
                value={leadId}
                onValueChange={(value) => setLeadId(value ?? "")}
                disabled={submitting || loadingLeads || leads.length === 0}
                items={leads.map((lead) => ({
                  value: lead.id,
                  label: `${lead.student.fullName} — ${lead.student.mobile}`,
                }))}
              >
                <SelectTrigger
                  id="followup-lead"
                  className="w-full"
                  aria-invalid={Boolean(fieldErrors.leadId) || undefined}
                >
                  <SelectValue
                    placeholder={
                      loadingLeads
                        ? "Loading eligible leads"
                        : leads.length === 0
                          ? "No eligible active leads available"
                          : "Select a student lead"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {leads.map((lead) => (
                      <SelectItem key={lead.id} value={lead.id}>
                        {lead.student.fullName} — {lead.student.mobile}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            )}
            {needsLeadLookup && !loadingLeads && leads.length === 0 && (
              <FieldDescription>
                No eligible active leads found. Converted, lost, and archived
                leads cannot receive new follow-ups.
              </FieldDescription>
            )}
            {fieldErrors.leadId && (
              <FieldError>{fieldErrors.leadId}</FieldError>
            )}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={Boolean(fieldErrors.scheduledAt) || undefined}>
              <FieldLabel htmlFor="followup-scheduled-at">
                Date &amp; time ({timezone})
              </FieldLabel>
              <Input
                id="followup-scheduled-at"
                type="datetime-local"
                value={scheduledLocal}
                onChange={(e) => setScheduledLocal(e.target.value)}
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.scheduledAt) || undefined}
                className="font-mono tabular-nums"
                required
              />
              {fieldErrors.scheduledAt && (
                <FieldError>{fieldErrors.scheduledAt}</FieldError>
              )}
            </Field>

            <Field
              data-invalid={
                Boolean(fieldErrors.communicationMethod) || undefined
              }
            >
              <FieldLabel htmlFor="followup-method">
                Communication method
              </FieldLabel>
              <Select
                value={method}
                onValueChange={(value) =>
                  setMethod((value as CommunicationMethod) ?? "CALL")
                }
                disabled={submitting}
                items={METHOD_OPTIONS}
              >
                <SelectTrigger
                  id="followup-method"
                  className="w-full"
                  aria-invalid={
                    Boolean(fieldErrors.communicationMethod) || undefined
                  }
                >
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
              {fieldErrors.communicationMethod && (
                <FieldError>{fieldErrors.communicationMethod}</FieldError>
              )}
            </Field>
          </div>

          <Field data-invalid={Boolean(fieldErrors.purpose) || undefined}>
            <FieldLabel htmlFor="followup-purpose">Purpose</FieldLabel>
            <Textarea
              id="followup-purpose"
              rows={3}
              placeholder="Discuss batch schedule, fee structure, or demo session confirmation"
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
            disabled={submitting || (needsLeadLookup && leads.length === 0)}
          >
            {submitting && (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            )}
            {isEditMode ? "Save changes" : "Schedule follow-up"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function ScheduleFollowUpDialog({
  open,
  onOpenChange,
  editingFollowUp = null,
  preselectedLead = null,
  timezone = DEFAULT_BUSINESS_TIMEZONE,
  onSuccess,
}: ScheduleFollowUpDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <ScheduleFollowUpDialogBody
          key={editingFollowUp?.id ?? preselectedLead?.id ?? "create"}
          onOpenChange={onOpenChange}
          editingFollowUp={editingFollowUp}
          preselectedLead={preselectedLead}
          timezone={timezone}
          onSuccess={onSuccess}
        />
      )}
    </Dialog>
  );
}
