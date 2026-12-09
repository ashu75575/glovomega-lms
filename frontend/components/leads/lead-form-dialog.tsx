"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { AlertCircle, ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import { ApiError } from "@/lib/api";
import {
  checkLeadDuplicates,
  createLead,
  fetchLeadOptions,
  updateLead,
  type CourseOption,
  type LeadDuplicateMatch,
  type LeadSummary,
  type LearningMode,
  type SourceOption,
} from "@/lib/followups-api";
import type { PriorityLevel } from "@/components/shared/status-badge";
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

const PRIORITY_OPTIONS: Array<{ value: PriorityLevel; label: string }> = [
  { value: "HIGH", label: "High" },
  { value: "MEDIUM", label: "Medium" },
  { value: "LOW", label: "Low" },
];

const LEARNING_MODE_OPTIONS: Array<{ value: LearningMode; label: string }> = [
  { value: "OFFLINE", label: "Offline" },
  { value: "ONLINE", label: "Online" },
  { value: "HYBRID", label: "Hybrid" },
];

interface LeadFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingLead?: LeadSummary | null;
  onSuccess: (lead: LeadSummary, mode: "create" | "edit") => void;
}

function hasAnyOptionalDetails(lead: LeadSummary | null | undefined): boolean {
  if (!lead) return false;
  return Boolean(
    lead.student.alternateMobile ||
      lead.student.email ||
      lead.student.location ||
      lead.student.educationLevel ||
      lead.student.guardian.name ||
      lead.student.guardian.mobile ||
      lead.learningPreference.mode ||
      lead.learningPreference.preferredBatch ||
      lead.expectedBudget !== null ||
      lead.remarks
  );
}

function LeadFormDialogBody({
  onOpenChange,
  editingLead,
  onSuccess,
}: Omit<LeadFormDialogProps, "open">) {
  const isEditMode = Boolean(editingLead);

  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [sources, setSources] = useState<SourceOption[]>([]);
  const [loadingOptions, setLoadingOptions] = useState(true);

  const [fullName, setFullName] = useState(editingLead?.student.fullName ?? "");
  const [mobile, setMobile] = useState(editingLead?.student.mobile ?? "");
  const [courseId, setCourseId] = useState(editingLead?.course.courseId ?? "");
  const [sourceId, setSourceId] = useState(editingLead?.source.sourceId ?? "");
  const [priority, setPriority] = useState<PriorityLevel>(
    editingLead?.priority ?? "MEDIUM"
  );

  const [showOptional, setShowOptional] = useState(() =>
    hasAnyOptionalDetails(editingLead)
  );
  const [alternateMobile, setAlternateMobile] = useState(
    editingLead?.student.alternateMobile ?? ""
  );
  const [email, setEmail] = useState(editingLead?.student.email ?? "");
  const [location, setLocation] = useState(editingLead?.student.location ?? "");
  const [educationLevel, setEducationLevel] = useState(
    editingLead?.student.educationLevel ?? ""
  );
  const [guardianName, setGuardianName] = useState(
    editingLead?.student.guardian.name ?? ""
  );
  const [guardianMobile, setGuardianMobile] = useState(
    editingLead?.student.guardian.mobile ?? ""
  );
  const [learningMode, setLearningMode] = useState<string>(
    editingLead?.learningPreference.mode ?? "NONE"
  );
  const [preferredBatch, setPreferredBatch] = useState(
    editingLead?.learningPreference.preferredBatch ?? ""
  );
  const [expectedBudget, setExpectedBudget] = useState(
    editingLead?.expectedBudget !== null &&
      editingLead?.expectedBudget !== undefined
      ? String(editingLead.expectedBudget)
      : ""
  );
  const [remarks, setRemarks] = useState(editingLead?.remarks ?? "");

  const [duplicates, setDuplicates] = useState<LeadDuplicateMatch[]>([]);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);
  const [duplicateReason, setDuplicateReason] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    fetchLeadOptions()
      .then((opts) => {
        if (!active) return;
        setCourses(opts.courses);
        setSources(opts.sources);
        if (!editingLead) {
          setCourseId((prev) => prev || opts.courses[0]?.id || "");
          setSourceId((prev) => prev || opts.sources[0]?.id || "");
        }
      })
      .catch((err) => {
        if (!active) return;
        setFormError(
          err instanceof Error
            ? err.message
            : "Could not load course and source options."
        );
      })
      .finally(() => {
        if (active) setLoadingOptions(false);
      });

    return () => {
      active = false;
    };
  }, [editingLead]);

  async function handleMobileBlur() {
    if (isEditMode) return;
    const digits = mobile.replace(/\D/g, "");
    if (digits.length < 10) {
      setDuplicates([]);
      setConfirmDuplicate(false);
      return;
    }
    try {
      const matches = await checkLeadDuplicates(mobile);
      setDuplicates(matches);
      if (matches.length === 0) {
        setConfirmDuplicate(false);
        setDuplicateReason("");
      }
    } catch {
      // Ignore silent lookup failures; server validates on submit.
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const nextErrors: Record<string, string> = {};
    if (!fullName.trim()) {
      nextErrors.fullName = "Student full name is required.";
    }
    const mobileDigits = mobile.replace(/\D/g, "");
    if (!mobile.trim()) {
      nextErrors.mobile = "Mobile number is required.";
    } else if (mobileDigits.length < 10 || mobileDigits.length > 15) {
      nextErrors.mobile = "Enter a valid mobile number (10–15 digits).";
    }
    if (!courseId) {
      nextErrors.courseId = "Select an interested course.";
    }
    if (!sourceId) {
      nextErrors.sourceId = "Select a lead source.";
    }
    if (expectedBudget.trim()) {
      const parsed = Number(expectedBudget);
      if (!Number.isFinite(parsed) || parsed < 0) {
        nextErrors.expectedBudget = "Expected budget must be 0 or greater.";
      }
    }
    if (!isEditMode && duplicates.length > 0 && !confirmDuplicate) {
      nextErrors.confirmDuplicate =
        "Confirm duplicate creation before saving this mobile number again.";
    }
    if (
      !isEditMode &&
      confirmDuplicate &&
      !duplicateReason.trim()
    ) {
      nextErrors.duplicateReason =
        "Provide a reason for creating an intentional duplicate.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    const payload = {
      fullName: fullName.trim(),
      mobile: mobile.trim(),
      courseId,
      sourceId,
      priority,
      alternateMobile: alternateMobile.trim() || null,
      email: email.trim() || null,
      location: location.trim() || null,
      educationLevel: educationLevel.trim() || null,
      guardianName: guardianName.trim() || null,
      guardianMobile: guardianMobile.trim() || null,
      learningMode:
        learningMode === "NONE" ? null : (learningMode as LearningMode),
      preferredBatch: preferredBatch.trim() || null,
      expectedBudget: expectedBudget.trim() ? Number(expectedBudget) : null,
      remarks: remarks.trim() || null,
    };

    try {
      if (editingLead) {
        const updated = await updateLead(editingLead.id, payload);
        onSuccess(updated, "edit");
      } else {
        const created = await createLead({
          ...payload,
          confirmDuplicate,
          duplicateReason: confirmDuplicate
            ? duplicateReason.trim()
            : undefined,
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
        if (err.status === 409 && !isEditMode) {
          checkLeadDuplicates(mobile)
            .then(setDuplicates)
            .catch(() => {});
        }
      } else {
        setFormError("Unable to save lead. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <DialogTitle>
          {isEditMode ? "Edit lead" : "Add new lead"}
        </DialogTitle>
        <DialogDescription>
          {isEditMode
            ? "Update student details, course interest, source, or priority. Material changes are recorded in the timeline."
            : "Capture a student enquiry. New leads start with status NEW and default priority MEDIUM."}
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
            <Field data-invalid={Boolean(fieldErrors.fullName) || undefined}>
              <FieldLabel htmlFor="lead-full-name">
                Student full name *
              </FieldLabel>
              <Input
                id="lead-full-name"
                placeholder="Aarav Sharma"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                disabled={submitting}
                aria-invalid={Boolean(fieldErrors.fullName) || undefined}
                required
              />
              {fieldErrors.fullName && (
                <FieldError>{fieldErrors.fullName}</FieldError>
              )}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.mobile) || undefined}>
              <FieldLabel htmlFor="lead-mobile">Mobile number *</FieldLabel>
              <Input
                id="lead-mobile"
                placeholder="+91 98765 43210"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                onBlur={handleMobileBlur}
                disabled={submitting}
                className="font-mono tabular-nums"
                aria-invalid={Boolean(fieldErrors.mobile) || undefined}
                required
              />
              {fieldErrors.mobile && (
                <FieldError>{fieldErrors.mobile}</FieldError>
              )}
            </Field>
          </div>

          {!isEditMode && duplicates.length > 0 && (
            <Alert>
              <AlertCircle />
              <AlertDescription className="flex flex-col gap-2">
                <span>
                  Matching mobile found on {duplicates.length} existing{" "}
                  {duplicates.length === 1 ? "lead" : "leads"}:
                </span>
                <ul className="flex flex-col gap-1 text-xs">
                  {duplicates.map((dup) => (
                    <li key={dup.id}>
                      <Link
                        href={`/leads/${dup.id}`}
                        className="font-medium underline underline-offset-4"
                      >
                        {dup.fullName}
                      </Link>{" "}
                      — {dup.courseName} ({dup.status}
                      {dup.isArchived ? ", Archived" : ""})
                    </li>
                  ))}
                </ul>
                <label className="flex items-center gap-2 pt-1 text-xs font-medium text-foreground">
                  <input
                    type="checkbox"
                    checked={confirmDuplicate}
                    onChange={(e) => setConfirmDuplicate(e.target.checked)}
                    disabled={submitting}
                  />
                  <span>Create intentional duplicate enquiry</span>
                </label>
                {fieldErrors.confirmDuplicate && (
                  <FieldError>{fieldErrors.confirmDuplicate}</FieldError>
                )}
                {confirmDuplicate && (
                  <Field
                    data-invalid={
                      Boolean(fieldErrors.duplicateReason) || undefined
                    }
                  >
                    <FieldLabel htmlFor="lead-duplicate-reason">
                      Duplicate reason *
                    </FieldLabel>
                    <Input
                      id="lead-duplicate-reason"
                      placeholder="Sibling enquiry or separate course interest"
                      value={duplicateReason}
                      onChange={(e) => setDuplicateReason(e.target.value)}
                      disabled={submitting}
                      aria-invalid={
                        Boolean(fieldErrors.duplicateReason) || undefined
                      }
                    />
                    {fieldErrors.duplicateReason && (
                      <FieldError>{fieldErrors.duplicateReason}</FieldError>
                    )}
                  </Field>
                )}
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <Field data-invalid={Boolean(fieldErrors.courseId) || undefined}>
              <FieldLabel htmlFor="lead-course">Interested course *</FieldLabel>
              <Select
                value={courseId}
                onValueChange={(value) => setCourseId(value ?? "")}
                disabled={submitting || loadingOptions}
                items={[
                  ...(editingLead?.course.courseId &&
                  !courses.some((c) => c.id === editingLead.course.courseId)
                    ? [
                        {
                          value: editingLead.course.courseId,
                          label: `${editingLead.course.nameSnapshot} (Inactive)`,
                        },
                      ]
                    : []),
                  ...courses.map((c) => ({ value: c.id, label: c.name })),
                ]}
              >
                <SelectTrigger
                  id="lead-course"
                  className="w-full"
                  aria-invalid={Boolean(fieldErrors.courseId) || undefined}
                >
                  <SelectValue
                    placeholder={
                      loadingOptions ? "Loading courses" : "Select course"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {editingLead?.course.courseId &&
                      !courses.some(
                        (c) => c.id === editingLead.course.courseId
                      ) && (
                        <SelectItem value={editingLead.course.courseId}>
                          {editingLead.course.nameSnapshot} (Inactive)
                        </SelectItem>
                      )}
                    {courses.map((course) => (
                      <SelectItem key={course.id} value={course.id}>
                        {course.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {fieldErrors.courseId && (
                <FieldError>{fieldErrors.courseId}</FieldError>
              )}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.sourceId) || undefined}>
              <FieldLabel htmlFor="lead-source">Lead source *</FieldLabel>
              <Select
                value={sourceId}
                onValueChange={(value) => setSourceId(value ?? "")}
                disabled={submitting || loadingOptions}
                items={[
                  ...(editingLead?.source.sourceId &&
                  !sources.some((s) => s.id === editingLead.source.sourceId)
                    ? [
                        {
                          value: editingLead.source.sourceId,
                          label: `${editingLead.source.nameSnapshot} (Inactive)`,
                        },
                      ]
                    : []),
                  ...sources.map((s) => ({ value: s.id, label: s.name })),
                ]}
              >
                <SelectTrigger
                  id="lead-source"
                  className="w-full"
                  aria-invalid={Boolean(fieldErrors.sourceId) || undefined}
                >
                  <SelectValue
                    placeholder={
                      loadingOptions ? "Loading sources" : "Select source"
                    }
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {editingLead?.source.sourceId &&
                      !sources.some(
                        (s) => s.id === editingLead.source.sourceId
                      ) && (
                        <SelectItem value={editingLead.source.sourceId}>
                          {editingLead.source.nameSnapshot} (Inactive)
                        </SelectItem>
                      )}
                    {sources.map((source) => (
                      <SelectItem key={source.id} value={source.id}>
                        {source.name}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              {fieldErrors.sourceId && (
                <FieldError>{fieldErrors.sourceId}</FieldError>
              )}
            </Field>

            <Field>
              <FieldLabel htmlFor="lead-priority">Priority</FieldLabel>
              <Select
                value={priority}
                onValueChange={(value) =>
                  setPriority((value as PriorityLevel) ?? "MEDIUM")
                }
                disabled={submitting}
                items={PRIORITY_OPTIONS}
              >
                <SelectTrigger id="lead-priority" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {PRIORITY_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>
          </div>

          <div className="border-t border-border pt-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="-ml-2 text-muted-foreground"
              onClick={() => setShowOptional((prev) => !prev)}
            >
              {showOptional ? (
                <ChevronUp data-icon="inline-start" />
              ) : (
                <ChevronDown data-icon="inline-start" />
              )}
              {showOptional
                ? "Hide optional student & guardian details"
                : "Add optional student, guardian & preference details"}
            </Button>
          </div>

          {showOptional && (
            <div className="flex flex-col gap-4 rounded-lg border border-border bg-muted/25 p-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  data-invalid={
                    Boolean(fieldErrors.alternateMobile) || undefined
                  }
                >
                  <FieldLabel htmlFor="lead-alt-mobile">
                    Alternate mobile
                  </FieldLabel>
                  <Input
                    id="lead-alt-mobile"
                    value={alternateMobile}
                    onChange={(e) => setAlternateMobile(e.target.value)}
                    disabled={submitting}
                    className="font-mono tabular-nums"
                  />
                  {fieldErrors.alternateMobile && (
                    <FieldError>{fieldErrors.alternateMobile}</FieldError>
                  )}
                </Field>

                <Field data-invalid={Boolean(fieldErrors.email) || undefined}>
                  <FieldLabel htmlFor="lead-email">Email</FieldLabel>
                  <Input
                    id="lead-email"
                    type="email"
                    placeholder="student@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={submitting}
                    aria-invalid={Boolean(fieldErrors.email) || undefined}
                  />
                  {fieldErrors.email && (
                    <FieldError>{fieldErrors.email}</FieldError>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="lead-location">Location</FieldLabel>
                  <Input
                    id="lead-location"
                    placeholder="Jaipur"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    disabled={submitting}
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="lead-education">
                    Education level
                  </FieldLabel>
                  <Input
                    id="lead-education"
                    placeholder="Class 12 / Graduate"
                    value={educationLevel}
                    onChange={(e) => setEducationLevel(e.target.value)}
                    disabled={submitting}
                  />
                </Field>

                <Field>
                  <FieldLabel htmlFor="lead-guardian-name">
                    Guardian name
                  </FieldLabel>
                  <Input
                    id="lead-guardian-name"
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    disabled={submitting}
                  />
                </Field>

                <Field
                  data-invalid={
                    Boolean(fieldErrors.guardianMobile) || undefined
                  }
                >
                  <FieldLabel htmlFor="lead-guardian-mobile">
                    Guardian mobile
                  </FieldLabel>
                  <Input
                    id="lead-guardian-mobile"
                    value={guardianMobile}
                    onChange={(e) => setGuardianMobile(e.target.value)}
                    disabled={submitting}
                    className="font-mono tabular-nums"
                  />
                  {fieldErrors.guardianMobile && (
                    <FieldError>{fieldErrors.guardianMobile}</FieldError>
                  )}
                </Field>

                <Field>
                  <FieldLabel htmlFor="lead-learning-mode">
                    Learning mode
                  </FieldLabel>
                  <Select
                    value={learningMode}
                    onValueChange={(value) => setLearningMode(value ?? "NONE")}
                    disabled={submitting}
                    items={[
                      { value: "NONE", label: "Not specified" },
                      ...LEARNING_MODE_OPTIONS,
                    ]}
                  >
                    <SelectTrigger id="lead-learning-mode" className="w-full">
                      <SelectValue placeholder="Not specified" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value="NONE">Not specified</SelectItem>
                        {LEARNING_MODE_OPTIONS.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    </SelectContent>
                  </Select>
                </Field>

                <Field>
                  <FieldLabel htmlFor="lead-preferred-batch">
                    Preferred batch
                  </FieldLabel>
                  <Input
                    id="lead-preferred-batch"
                    placeholder="Morning / Weekend"
                    value={preferredBatch}
                    onChange={(e) => setPreferredBatch(e.target.value)}
                    disabled={submitting}
                  />
                </Field>
              </div>

              <Field
                data-invalid={Boolean(fieldErrors.expectedBudget) || undefined}
              >
                <FieldLabel htmlFor="lead-budget">
                  Expected budget (INR)
                </FieldLabel>
                <Input
                  id="lead-budget"
                  type="number"
                  min={0}
                  step="1"
                  value={expectedBudget}
                  onChange={(e) => setExpectedBudget(e.target.value)}
                  disabled={submitting}
                  className="font-mono tabular-nums"
                />
                <FieldDescription>
                  Optional non-negative student fee expectation.
                </FieldDescription>
                {fieldErrors.expectedBudget && (
                  <FieldError>{fieldErrors.expectedBudget}</FieldError>
                )}
              </Field>

              <Field>
                <FieldLabel htmlFor="lead-remarks">Remarks</FieldLabel>
                <Textarea
                  id="lead-remarks"
                  rows={2}
                  placeholder="Initial enquiry notes or scholarship context"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  disabled={submitting}
                />
              </Field>
            </div>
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
          <Button type="submit" disabled={submitting || loadingOptions}>
            {submitting && (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            )}
            {isEditMode ? "Save changes" : "Create lead"}
          </Button>
        </DialogFooter>
      </form>
    </DialogContent>
  );
}

export function LeadFormDialog({
  open,
  onOpenChange,
  editingLead = null,
  onSuccess,
}: LeadFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <LeadFormDialogBody
          key={editingLead?.id ?? "create"}
          onOpenChange={onOpenChange}
          editingLead={editingLead}
          onSuccess={onSuccess}
        />
      )}
    </Dialog>
  );
}
