"use client";

import { useState, type FormEvent } from "react";
import { AlertCircle, Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import { completeFollowUp, type FollowUpItem } from "@/lib/followups-api";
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
import { Textarea } from "@/components/ui/textarea";

interface CompleteFollowUpDialogProps {
  followUp: FollowUpItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (updated: FollowUpItem) => void;
}

function CompleteFollowUpDialogBody({
  followUp,
  onOpenChange,
  onSuccess,
}: {
  followUp: FollowUpItem;
  onOpenChange: (open: boolean) => void;
  onSuccess: (updated: FollowUpItem) => void;
}) {
  const [outcome, setOutcome] = useState("");
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [outcomeError, setOutcomeError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedOutcome = outcome.trim();
    if (!trimmedOutcome) {
      setOutcomeError("Enter the follow-up outcome.");
      return;
    }

    setOutcomeError(null);
    setFormError(null);
    setSubmitting(true);

    try {
      const updated = await completeFollowUp(followUp.id, {
        outcome: trimmedOutcome,
        completionRemarks: remarks.trim() || undefined,
      });
      onSuccess(updated);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError("Unable to complete follow-up. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
      <DialogHeader>
        <DialogTitle>Mark follow-up completed</DialogTitle>
        <DialogDescription>
          {followUp.lead
            ? `Record the outcome for ${followUp.lead.fullName}. This writes an immutable entry to the lead timeline.`
            : "Record the completion outcome and remarks."}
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
          <Field data-invalid={Boolean(outcomeError) || undefined}>
            <FieldLabel htmlFor="complete-outcome">Outcome</FieldLabel>
            <Input
              id="complete-outcome"
              placeholder="Spoke with student, confirmed weekend demo visit"
              value={outcome}
              onChange={(e) => setOutcome(e.target.value)}
              disabled={submitting}
              aria-invalid={Boolean(outcomeError) || undefined}
              required
            />
            {outcomeError && <FieldError>{outcomeError}</FieldError>}
          </Field>

          <Field>
            <FieldLabel htmlFor="complete-remarks">
              Remarks (optional)
            </FieldLabel>
            <Textarea
              id="complete-remarks"
              rows={3}
              placeholder="Additional conversation notes or student questions"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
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
            Complete follow-up
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function CompleteFollowUpDialog({
  followUp,
  open,
  onOpenChange,
  onSuccess,
}: CompleteFollowUpDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && followUp && (
        <CompleteFollowUpDialogBody
          key={followUp.id}
          followUp={followUp}
          onOpenChange={onOpenChange}
          onSuccess={onSuccess}
        />
      )}
    </Dialog>
  );
}
