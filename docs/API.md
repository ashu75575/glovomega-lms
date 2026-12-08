# API Documentation

Base URL: `/api/v1`

## Response Envelope

All endpoints return a consistent JSON envelope.

### Success

```json
{
  "success": true,
  "message": "OK",
  "data": {}
}
```

### Error

```json
{
  "success": false,
  "message": "Error summary",
  "errors": [
    {
      "field": "optionalFieldName",
      "message": "Detailed validation message"
    }
  ]
}
```

## Endpoints

### Health

#### `GET /api/v1/health`

Returns service health, uptime, and database connection state without exposing secrets.

**Response `200 OK`**

```json
{
  "success": true,
  "message": "Service is healthy",
  "data": {
    "status": "ok",
    "timestamp": "2026-12-08T16:30:00.000Z",
    "uptimeSeconds": 12.34,
    "database": {
      "status": "connected"
    }
  }
}
```

### Leads

All endpoints require operator authentication (`requireAuth`).

- `GET /api/v1/leads/options` — Active courses and lead sources for lead forms and filters.
- `GET /api/v1/leads/duplicates?mobile=&excludeId=` — Normalized mobile duplicate lookup across active and archived leads.
- `GET /api/v1/leads?search=&status=&priority=&courseId=&sourceId=&learningMode=&archived=active|archived|all&eligibleOnly=&sort=&page=1&limit=20` — Server-filtered and paginated list of leads.
- `POST /api/v1/leads` — Create a new lead (`NEW` status, `MEDIUM` priority default). Returns `409` if duplicate mobile matches exist without `confirmDuplicate: true` + `duplicateReason`. Creates `LEAD_CREATED` activity transactionally.
- `GET /api/v1/leads/:id` — Full lead detail with student, guardian, preferences, admission/loss snapshots, and next follow-up.
- `PATCH /api/v1/leads/:id` — Update editable lead fields and priority (rejects direct status edits). Writes `LEAD_UPDATED` / `LEAD_PRIORITY_CHANGED` activity transactionally.
- `PATCH /api/v1/leads/:id/status` — Enforce status transitions (`NEW`, `CONTACTED`, `INTERESTED`, `FOLLOW_UP`, `CONVERTED`, `LOST`), require `admissionDate` + `enrolledCourseName` for `CONVERTED`, `lossReason` for `LOST`, `reopenReason` when leaving terminal status, resolve pending follow-ups on terminal transitions, and write audit activities transactionally.
- `POST /api/v1/leads/:id/archive` — Archive lead while preserving follow-ups and history.
- `POST /api/v1/leads/:id/restore` — Restore archived lead to active views.
- `DELETE /api/v1/leads/:id` — Permanently delete lead and associated follow-ups/activities transactionally.

### Follow-ups

All endpoints require operator authentication (`requireAuth`). `OVERDUE` is derived (`status === 'PENDING' && scheduledAt < now`) and never persisted.

- `GET /api/v1/followups?view=today&method=&leadId=&search=&sort=&page=1&limit=20`
  - `view`: `overdue` | `today` | `upcoming` | `completed` | `cancelled` | `all`
  - Returns `items`, `pagination`, `counts` (across views), and `timezone` (`Asia/Kolkata` default).
- `GET /api/v1/followups/:id` — Single follow-up record.
- `POST /api/v1/followups` — Schedule follow-up (`leadId`, `scheduledAt`, `communicationMethod`, `purpose`). Rejects archived/converted/lost leads (`409`). Writes `FOLLOW_UP_SCHEDULED` activity transactionally without changing lead status.
- `PATCH /api/v1/followups/:id` — Edit `PENDING` follow-up (`scheduledAt`, `communicationMethod`, `purpose`). Rejects `COMPLETED`/`CANCELLED` (`409`). Writes `FOLLOW_UP_UPDATED` activity transactionally.
- `POST /api/v1/followups/:id/complete` — Mark `PENDING` follow-up `COMPLETED` (`outcome`, optional `completionRemarks`). Sets `completedAt` and writes `FOLLOW_UP_COMPLETED` activity transactionally.
- `POST /api/v1/followups/:id/reschedule` — Reschedule `PENDING` follow-up (`scheduledAt`, optional `communicationMethod`, `purpose`, `reason`). Marks original `CANCELLED` (`rescheduledTo`), creates new `PENDING` follow-up (`rescheduledFrom`), and writes `FOLLOW_UP_RESCHEDULED` activity transactionally.
- `POST /api/v1/followups/:id/cancel` — Cancel `PENDING` follow-up (optional `reason`). Writes `FOLLOW_UP_CANCELLED` activity transactionally.

### Communication & Activity History

All endpoints require operator authentication (`requireAuth`). Activities are append-only (no `PATCH` or `DELETE` routes).

- `GET /api/v1/leads/:leadId/activities?page=1&limit=20&order=desc` — Paginated chronological activity timeline for a lead.
- `POST /api/v1/leads/:leadId/activities` — Record manual communication (`type`: `CALL` | `WHATSAPP` | `EMAIL` | `MEETING` | `NOTE`, `description`). Rejects system event types (`400`); server assigns `actorId` and `createdAt`.
