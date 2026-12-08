"use client";

import { useState } from "react";
import { AlertCircle } from "lucide-react";
import { ApiError } from "@/lib/api";
import { cancelFollowUp, type FollowUpItem } from "@/lib/followups-api";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

interface CancelFollowUpDialogProps {
  followUp: FollowUpItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (cancelled: FollowUpItem) => void;
}

function CancelFollowUpDialogBody({
  followUp,
  open,
  onOpenChange,
  onSuccess,
}: {
  followUp: FollowUpItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (cancelled: FollowUpItem) => void;
}) {
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleConfirm() {
    setErrorMessage(null);
    setSubmitting(true);

    try {
      const cancelled = await cancelFollowUp(followUp.id, {
        reason: reason.trim() || undefined,
      });
      onSuccess(cancelled);
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Unable to cancel follow-up. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Cancel follow-up"
      description={
        followUp.lead
          ? `Cancel the scheduled follow-up for ${followUp.lead.fullName}? Cancelled tasks remain in audit history.`
          : "Cancel this scheduled follow-up? Cancelled tasks remain in audit history."
      }
      confirmLabel="Cancel follow-up"
      cancelLabel="Keep scheduled"
      variant="destructive"
      loading={submitting}
      onConfirm={handleConfirm}
    >
      <div className="flex flex-col gap-3">
        {errorMessage && (
          <Alert variant="destructive">
            <AlertCircle />
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}

        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="cancel-followup-reason">
              Cancellation reason (optional)
            </FieldLabel>
            <Input
              id="cancel-followup-reason"
              placeholder="Student already visited campus"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              disabled={submitting}
            />
          </Field>
        </FieldGroup>
      </div>
    </ConfirmDialog>
  );
}

export function CancelFollowUpDialog({
  followUp,
  open,
  onOpenChange,
  onSuccess,
}: CancelFollowUpDialogProps) {
  if (!open || !followUp) {
    return null;
  }

  return (
    <CancelFollowUpDialogBody
      key={followUp.id}
      followUp={followUp}
      open={open}
      onOpenChange={onOpenChange}
      onSuccess={onSuccess}
    />
  );
}
