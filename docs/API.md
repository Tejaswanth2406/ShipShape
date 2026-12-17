# API

The API uses the `/api/v1` base path and JSON request/response bodies. Successful
responses use `{ "success": true, "message": "...", "data": ... }`. Errors use
`{ "success": false, "message": "..." }`.

## Authentication

### `POST /api/v1/auth/register`

Creates a member account. The request accepts only the fields below; extra fields
such as `role` are ignored, and new accounts always receive the `member` role.
Admin accounts must be created through a controlled seed process.

Request:

```json
{
  "name": "Taylor Example",
  "email": "taylor@example.com",
  "password": "a-safe-password"
}
```

`name` must contain 2–100 characters, `email` must be valid, and `password` must
contain at least 8 characters and no more than 72 UTF-8 bytes.

Response (`201 Created`):

```json
{
  "success": true,
  "message": "Registration successful",
  "data": {
    "user": {
      "id": "user-id",
      "name": "Taylor Example",
      "email": "taylor@example.com",
      "role": "member"
    },
    "accessToken": "jwt"
  }
}
```

Status codes: `400` invalid or missing fields, `409` email already registered.

To create an administrator outside public registration, provide
`ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` through a secure environment
and run `npm run seed:admin --workspace=server`. The command creates a new
administrator only; it does not promote or overwrite an existing account.

### `POST /api/v1/auth/login`

Request:

```json
{
  "email": "taylor@example.com",
  "password": "a-safe-password"
}
```

Response (`200 OK`) returns `data.user` (the same safe profile fields as
registration) and `data.accessToken`.

Status codes: `400` invalid request, `401` invalid credentials. The credential
error is identical whether the email is unknown or the password is incorrect.

### `GET /api/v1/auth/me`

Requires `Authorization: Bearer <accessToken>`.

Response (`200 OK`):

```json
{
  "success": true,
  "message": "Authenticated user profile",
  "data": {
    "user": {
      "id": "user-id",
      "name": "Taylor Example",
      "email": "taylor@example.com",
      "role": "member"
    }
  }
}
```

Status codes: `401` missing, invalid, expired, or otherwise unusable token.

### `POST /api/v1/auth/logout`

No request body or authentication header is required. Returns `200 OK` with
`data: null`. Access tokens are stateless JWTs and are not invalidated by this
endpoint; clients must dispose of the token locally. The token remains usable
until it expires.

### Local first-account setup

Public registration is enabled at the API and through the **Create one** option
on the login screen. Registration creates a `member`; it ignores any
client-supplied `role`. A member account is sufficient to sign in and use the
authenticated workspace. There are no default credentials.

The server requires `MONGODB_URI`, `CLIENT_URL`, `JWT_SECRET`, and
`JWT_EXPIRES_IN` in the root environment configuration. Set a strong secret
locally; do not commit `.env` or paste credentials into source code, shell
commands, or logs.

From the repository root, start both applications with:

```powershell
npm run dev
```

In PowerShell, create a member account without putting the password in command
history or printing the returned access token:

```powershell
$accountName = Read-Host "Name"
$accountEmail = Read-Host "Email"
$securePassword = Read-Host "Password" -AsSecureString
$passwordPointer = [IntPtr]::Zero
try {
  $passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
  $password = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  $payload = @{ name = $accountName; email = $accountEmail; password = $password } | ConvertTo-Json
  $registration = Invoke-RestMethod `
    -Uri "http://localhost:5000/api/v1/auth/register" `
    -Method Post `
    -ContentType "application/json" `
    -Body $payload
  $registration.data.user | Select-Object id, name, email, role
} finally {
  if ($passwordPointer -ne [IntPtr]::Zero) {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  }
  $password = $null
  $payload = $null
  $registration = $null
  Remove-Variable securePassword -ErrorAction SilentlyContinue
}
```

The password is converted to a normal string in process memory only to create
the HTTPS/HTTP request body; use this local example only against a trusted
development API. The API hashes it before storage. Duplicate email addresses
are rejected with `409`.

Alternatively, open `http://localhost:5173/login`, choose **Create one**, and
submit the name, email, and password in the form. Successful registration
returns the safe member profile and access token, and signs the user into the
workspace. The client stores the JWT in `localStorage` and attaches it as a
bearer token.
Refresh the page to verify session restoration through `GET /api/v1/auth/me`;
the authenticated profile and protected workspace should remain available.
Use the profile menu's **Sign out** action to clear the client-side token.
Logout does not revoke a stateless JWT; it remains valid until its configured
expiry.

An administrator is not required for initial login. If an admin account is
specifically needed, the existing `npm run seed:admin --workspace=server`
command creates one from `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD`
environment variables, hashes the password through the User model, and fails
on duplicate email rather than promoting or overwriting an account. Do not put
those values in a command line or commit them.

## Services

All service endpoints require `Authorization: Bearer <accessToken>` before
service data is returned or mutated. Any authenticated member or admin can list,
view, create, and update services. Deleting services requires the `admin` role.

Service responses contain `id`, `name`, `slug`, optional `description`,
`repositoryUrl`, and `owner`, `status`, `isArchived`, `createdBy`, `createdAt`,
and `updatedAt`. `owner` is a validated plain-text team/owner label, not an
account identity. The API derives `createdBy` from the authenticated user; it
does not accept creator IDs or client-generated slugs.

### `GET /api/v1/services`

Returns a paginated list, newest first. Query parameters:

| Parameter | Default | Rules |
| --- | --- | --- |
| `page` | `1` | Integer from 1 to 100,000 |
| `limit` | `20` | Integer from 1 to 100 |
| `search` | — | 1–100 characters; case-insensitive match against name and description |
| `status` | — | `active` or `archived`; explicitly requesting `archived` includes archived services |

Example: `GET /api/v1/services?page=1&limit=20&search=payments&status=active`

Without `status=archived`, archived services are excluded. Existing service
documents without an `isArchived` value are treated as not archived for
backwards compatibility.

Response (`200 OK`):

```json
{
  "success": true,
  "message": "Services retrieved successfully",
  "data": {
    "services": [
      {
        "id": "service-id",
        "name": "Payments API",
        "slug": "payments-api",
        "description": "Payment processing service",
        "repositoryUrl": "https://github.com/example/payments",
        "owner": "Platform Team",
        "status": "active",
        "isArchived": false,
        "createdBy": "user-id",
        "createdAt": "2026-12-17T00:00:00.000Z",
        "updatedAt": "2026-12-17T00:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPreviousPage": false
    }
  }
}
```

Status codes: `200` success, `400` invalid query, `401` missing or invalid token.

### `POST /api/v1/services`

Creates a service. `name` is required (2–120 characters). Optional fields:
`description` (up to 2,000 characters), `repositoryUrl` (HTTP/HTTPS URL without
embedded credentials), `owner` (up to 120 characters), and `status` (`active`
or `archived`, default `active`). Creating with `status: "archived"` also sets
`isArchived: true`.

Request:

```json
{
  "name": "Payments API",
  "description": "Payment processing service",
  "repositoryUrl": "https://github.com/example/payments",
  "owner": "Platform Team"
}
```

Response (`201 Created`):

```json
{
  "success": true,
  "message": "Service created successfully",
  "data": {
    "service": {
      "id": "service-id",
      "name": "Payments API",
      "slug": "payments-api",
      "description": "Payment processing service",
      "repositoryUrl": "https://github.com/example/payments",
      "owner": "Platform Team",
      "status": "active",
      "isArchived": false,
      "createdBy": "user-id",
      "createdAt": "2026-12-17T00:00:00.000Z",
      "updatedAt": "2026-12-17T00:00:00.000Z"
    }
  }
}
```

The server generates a normalized lowercase slug from `name`.

Status codes: `201` created, `400` invalid body or protected/unknown field,
`401` missing or invalid token, `409` duplicate name or slug collision.

### `GET /api/v1/services/:id`

Returns one service by its 24-character MongoDB ObjectId.

Response (`200 OK`) uses the same `data.service` structure as service creation,
with the message `Service retrieved successfully`.

Status codes: `200` success, `400` invalid ObjectId, `401` missing or invalid
token, `404` service not found.

### `PATCH /api/v1/services/:id`

Updates one or more of `name`, `description`, `repositoryUrl`, `owner`, and
`status`. At least one field is required. A changed name regenerates the slug.
Setting `status` to `archived` sets `isArchived: true`; archived services cannot
be updated or reactivated.
Protected and unknown fields (including `createdBy`, `role`, `slug`, `_id`, and
`__v`) are rejected.

Request:

```json
{
  "name": "Payments Platform",
  "status": "archived"
}
```

Response (`200 OK`) uses the same `data.service` structure as service creation,
with the message `Service updated successfully`.

Status codes: `200` updated, `400` invalid body/ObjectId or protected field,
`401` missing or invalid token, `404` service not found, `409` slug collision
or service already archived.

### `DELETE /api/v1/services/:id`

Admin only. Archives the service without deleting its MongoDB document. The
response includes the retained service in `data.service`, with
`status: "archived"`, `isArchived: true`, and the message
`Service archived successfully`. Existing releases, incidents, and activity
references are preserved. The service remains available by ID and in an
explicit `status=archived` list; it is omitted from normal service listings.
New releases and incidents cannot be created for archived services.

Status codes: `200` archived, `400` invalid ObjectId, `401` missing or invalid
token, `403` member role, `404` service not found, `409` service is already
archived.

## Releases

Every release endpoint requires `Authorization: Bearer <accessToken>`.
Authenticated users can view and create releases. Only the release creator or an
admin can update descriptive fields, checklist items, blockers, evaluate
readiness, or transition lifecycle status.

Release responses use `data.release` and include `id`, `service`, `version`,
optional `description`, lifecycle `status`, `createdBy`, `checklist`, `blockers`,
`readiness`, `createdAt`, and `updatedAt`. Embedded checklist and blocker items
have their own `id` values. Creator and updater references are set by the
server, not accepted from request bodies.

Example `data.release`:

```json
{
  "id": "release-id",
  "service": "service-id",
  "version": "2.4.0",
  "description": "Quarterly platform release",
  "status": "in_progress",
  "createdBy": "user-id",
  "checklist": [
    {
      "id": "check-id",
      "title": "Run integration tests",
      "required": true,
      "status": "passed",
      "updatedBy": "user-id",
      "updatedAt": "2026-12-17T00:00:00.000Z"
    }
  ],
  "blockers": [],
  "readiness": {
    "score": 100,
    "isReady": true,
    "status": "ready",
    "evaluatedAt": "2026-12-17T00:00:00.000Z",
    "summary": {
      "totalChecks": 1,
      "passedChecks": 1,
      "pendingChecks": 0,
      "failedChecks": 0,
      "openBlockers": 0,
      "criticalBlockers": 0,
      "requiredChecks": 1,
      "incompleteRequiredChecks": 0,
      "failedRequiredChecks": 0
    }
  },
  "createdAt": "2026-12-17T00:00:00.000Z",
  "updatedAt": "2026-12-17T00:00:00.000Z"
}
```

### `POST /api/v1/releases`

Creates a release in `draft` status. `service` must be a valid existing Service
ObjectId. `version` is required (1–100 characters); `description` is optional
(up to 2,000 characters). The service and creator cannot be changed through
this request.

Request:

```json
{
  "service": "service-id",
  "version": "2.4.0",
  "description": "Quarterly platform release"
}
```

Response (`201 Created`) includes a release with empty `checklist` and
`blockers`, `status: "draft"`, and initial readiness score `0`.

Status codes: `201` created, `400` invalid body or service ObjectId, `401`
missing/invalid token, `404` service not found, `409` service is archived or
version already exists for this service.

### `GET /api/v1/releases`

Returns paginated releases, newest first. Query parameters:

| Parameter | Default | Rules |
| --- | --- | --- |
| `page` | `1` | Integer from 1 to 100,000 |
| `limit` | `20` | Integer from 1 to 100 |
| `service` | — | Service ObjectId |
| `status` | — | `draft`, `in_progress`, `ready`, `blocked`, `deployed`, or `cancelled` |
| `search` | — | 1–100 characters; case-insensitive match against version and description |

Example: `GET /api/v1/releases?service=service-id&status=in_progress&page=1&limit=20`

Response (`200 OK`) contains `data.releases` and `data.pagination` with `page`,
`limit`, `total`, `totalPages`, `hasNextPage`, and `hasPreviousPage`.
Each entry in `data.releases` uses the `data.release` shape above.

Status codes: `200` success, `400` invalid query, `401` missing/invalid token.

### `GET /api/v1/releases/:id`

Returns a release and its embedded checklist, blockers, and readiness data.
Response (`200 OK`) uses the standard success envelope with `data.release`.

Status codes: `200` success, `400` invalid ObjectId, `401` missing/invalid
token, `404` release not found.

### `PATCH /api/v1/releases/:id`

Updates descriptive fields only: `version` and/or `description`. At least one
field is required. `service`, lifecycle `status`, `createdBy`, `readiness`,
`checklist`, `blockers`, and unknown fields are rejected.

Request:

```json
{
  "version": "2.4.1",
  "description": "Updated release notes"
}
```

Response (`200 OK`) returns the updated `data.release`.

Status codes: `200` updated, `400` invalid/protected fields or ObjectId, `401`
missing/invalid token, `403` not creator/admin, `404` release not found, `409`
duplicate version for the service or terminal release.

### `POST /api/v1/releases/:id/checklist`

Adds a checklist item. New items start `pending`; `required` defaults to
`true`. Request fields: required `title` (1–200 characters), optional
`description` (up to 1,000 characters), and optional boolean `required`.

```json
{
  "title": "Run integration tests",
  "description": "Verify all supported database versions",
  "required": true
}
```

Response (`201 Created`) returns the updated `data.release`. Readiness is
recalculated.

### `PATCH /api/v1/releases/:id/checklist/:itemId`

Updates one or more of `title`, `description`, `required`, `status` (`pending`,
`passed`, `failed`), and `notes` (up to 1,000 characters). `updatedBy` and
`updatedAt` are server-managed. Readiness is recalculated.

Response (`200 OK`) returns the updated `data.release`.

### `DELETE /api/v1/releases/:id/checklist/:itemId`

Removes the checklist item and recalculates readiness. Response (`200 OK`)
returns the updated `data.release`.

Checklist status codes: `200`/`201` success, `400` invalid body or ObjectId,
`401` missing/invalid token, `403` not creator/admin, `404` release/item not
found, `409` release is deployed or cancelled.

### `POST /api/v1/releases/:id/blockers`

Adds an open blocker. Request requires `title` (1–200 characters) and
`severity` (`low`, `medium`, `high`, or `critical`); `description` is optional
(up to 1,000 characters). `status`, `createdBy`, `resolvedBy`, and resolution
time are server-managed.

```json
{
  "title": "Payment provider outage",
  "description": "Provider status is degraded",
  "severity": "critical"
}
```

Response (`201 Created`) returns the updated `data.release`. Readiness is
recalculated.

### `PATCH /api/v1/releases/:id/blockers/:blockerId/resolve`

Resolves an open blocker. No body is required. The server records `resolvedBy`
and `resolvedAt`, then recalculates readiness. Response (`200 OK`) returns the
updated `data.release`; already-resolved blockers return `409`.

Blocker status codes: `200`/`201` success, `400` invalid body or ObjectId, `401`
missing/invalid token, `403` not creator/admin, `404` release/blocker not found,
`409` blocker already resolved or release is terminal.

### `POST /api/v1/releases/:id/evaluate`

Explicitly evaluates and persists readiness. No body is required. Response
(`200 OK`) returns the updated `data.release`. Checklist/blocker changes also
trigger recalculation. If a change invalidates readiness while a release is in
`ready`, its lifecycle status returns to `in_progress`; it must pass readiness
again before it can become ready or deploy.

Status codes: `200` success, `400` invalid body or ObjectId, `401`
missing/invalid token, `403` not creator/admin, `404` release not found, `409`
release is deployed or cancelled.

### `POST /api/v1/releases/:id/transition`

Requests a lifecycle transition. Lifecycle status cannot be set via the
descriptive update endpoint.

Request:

```json
{
  "status": "in_progress"
}
```

Allowed transitions:

- `draft` → `in_progress`, `cancelled`
- `in_progress` → `ready`, `blocked`, `cancelled`
- `blocked` → `in_progress`, `cancelled`
- `ready` → `deployed`, `in_progress`, `cancelled`
- `deployed` and `cancelled` are terminal

Transitioning to `ready` requires `readiness.isReady: true`; deploying also
requires the release to be in `ready` and still satisfy readiness conditions.
Response (`200 OK`) returns the updated `data.release`.

Status codes: `200` transitioned, `400` invalid body or ObjectId, `401`
missing/invalid token, `403` not creator/admin, `404` release not found, `409`
invalid transition, unmet readiness conditions, or terminal release.

### Readiness rules

The score is `round(passed checklist items / total checklist items * 100)`; an
empty checklist scores `0` and is not ready. All required checks must be
`passed`, and no unresolved critical blocker may exist. Optional pending or
failed checks and non-critical open blockers do not independently prevent
readiness. Required failures or open critical blockers produce a blocked
readiness result regardless of score. A readiness score by itself never
authorizes deployment. If a checklist/blocker change invalidates a release in
`ready`, its lifecycle status returns to `in_progress`; it must pass readiness
again before it can become ready or deploy.

## Incidents

All incident endpoints require `Authorization: Bearer <accessToken>`.
Authenticated users can report and view incidents. The reporter, assigned user,
or an admin can update permitted incident fields, add notes, and transition
status. Only the reporter or an admin can assign or reassign an incident.
Assignees must be existing `member` or `admin` users.

Incident responses use `data.incident` and include the generated human-readable
`incidentNumber`, service and optional release IDs, severity, status, reporter
and assignee IDs, resolution timestamps, status history, investigation notes,
resolution history, and timestamps. All authorship and history fields are
server-managed.

Example `data.incident` after reporting:

```json
{
  "id": "incident-id",
  "incidentNumber": "INC-20261217-1A2B3C4D5E6F",
  "title": "Payment processing outage",
  "description": "Customers cannot complete card payments.",
  "service": "service-id",
  "release": "release-id",
  "severity": "high",
  "status": "open",
  "reportedBy": "user-id",
  "assignedTo": "assignee-id",
  "statusHistory": [
    {
      "id": "history-id",
      "fromStatus": null,
      "toStatus": "open",
      "changedBy": "user-id",
      "changedAt": "2026-12-17T00:00:00.000Z",
      "note": "Incident reported"
    }
  ],
  "investigationNotes": [],
  "resolutionHistory": [],
  "createdAt": "2026-12-17T00:00:00.000Z",
  "updatedAt": "2026-12-17T00:00:00.000Z"
}
```

### `POST /api/v1/incidents`

Reports an incident. `title` (1–200 characters), `description` (1–5,000
characters), `service` (existing Service ObjectId), and `severity` (`low`,
`medium`, `high`, or `critical`) are required. `release` and `assignedTo` are
optional ObjectIds. A supplied release must belong to the selected service;
the assignee must exist and have an eligible role. The initial status is
`open`, and the server appends the first status history entry.

Request:

```json
{
  "title": "Payment processing outage",
  "description": "Customers cannot complete card payments.",
  "service": "service-id",
  "release": "release-id",
  "severity": "high",
  "assignedTo": "user-id"
}
```

Response: `201 Created` with the incident under `data.incident`.

Status codes: `201` created, `400` invalid fields or release/service mismatch,
`401` missing/invalid token, `404` service, release, or assignee not found,
`409` service is archived or generated incident number collision.

### `GET /api/v1/incidents`

Returns incidents newest first with pagination. Query parameters:

| Parameter | Default | Rules |
| --- | --- | --- |
| `page` | `1` | Integer from 1 to 100,000 |
| `limit` | `20` | Integer from 1 to 100 |
| `service` | — | Service ObjectId |
| `release` | — | Release ObjectId |
| `severity` | — | `low`, `medium`, `high`, or `critical` |
| `status` | — | `open`, `investigating`, `monitoring`, `resolved`, or `closed` |
| `assignedTo` | — | User ObjectId |
| `search` | — | 1–100 characters; case-insensitive match against incident number, title, and description |

Example: `GET /api/v1/incidents?service=service-id&severity=high&status=open&page=1&limit=20`

Response (`200 OK`) contains `data.incidents` and `data.pagination` (`page`,
`limit`, `total`, `totalPages`, `hasNextPage`, `hasPreviousPage`). Each item
uses the `data.incident` shape above.

Status codes: `200` success, `400` invalid filters, `401` missing/invalid token.

### `GET /api/v1/incidents/:id`

Returns incident details including status history, investigation notes, and
resolution history in `data.incident`.

Status codes: `200` success, `400` invalid ObjectId, `401` missing/invalid
token, `404` incident not found.

### `PATCH /api/v1/incidents/:id`

Updates one or more descriptive fields: `title`, `description`, or `severity`.
At least one field is required. Ownership, service/release, assignment, status,
resolution, and history fields are rejected.

```json
{
  "title": "Payment outage investigation",
  "severity": "critical"
}
```

Response (`200 OK`) returns the updated `data.incident`.

Status codes: `200` updated, `400` invalid/protected fields or ObjectId, `401`
missing/invalid token, `403` not reporter/assignee/admin, `404` incident not
found, `409` incident is closed.

### `PATCH /api/v1/incidents/:id/assign`

The reporter or an admin may assign or reassign an incident. Assigned users
cannot reassign it. Send an existing member/admin user ID, or `null` to unassign.

```json
{
  "assignedTo": "user-id"
}
```

Response (`200 OK`) returns the updated `data.incident`.

Status codes: `200` assigned, `400` invalid assignment, `401` missing/invalid
token, `403` not reporter/admin, `404` incident or assignee not found, `409`
incident is closed.

### `POST /api/v1/incidents/:id/transition`

Performs an allowed status transition and appends a server-authored status
history entry. Allowed transitions are:

- `open` → `investigating`
- `investigating` → `monitoring` or `resolved`
- `monitoring` → `investigating` or `resolved`
- `resolved` → `closed` or `investigating`
- `closed` is terminal

Request:

```json
{
  "status": "investigating",
  "note": "Triage started"
}
```

Transitioning to `resolved` through this endpoint also requires a non-empty
`resolution`. The resolve and close endpoints below provide dedicated actions.
Response (`200 OK`) returns the updated `data.incident`.

Status codes: `200` transitioned, `400` invalid body/ObjectId, `401`
missing/invalid token, `403` not reporter/assignee/admin, `404` incident not
found, `409` transition is not allowed or incident is closed.

### `POST /api/v1/incidents/:id/notes`

Appends an investigation note; it never replaces previous notes. `content` is
required (1–4,000 characters). The server sets its author and timestamp.

```json
{
  "content": "Provider reports elevated latency."
}
```

Response (`201 Created`) returns the updated `data.incident`.

Status codes: `201` added, `400` empty/invalid content or ObjectId, `401`
missing/invalid token, `403` not reporter/assignee/admin, `404` incident not
found, `409` incident is closed.

### `POST /api/v1/incidents/:id/resolve`

Resolves an incident from `investigating` or `monitoring`. A non-empty
`resolution` (up to 4,000 characters) is required. The server records
`resolvedAt` and appends status history.

```json
{
  "resolution": "Restored the payment gateway configuration."
}
```

Response (`200 OK`) returns the updated `data.incident`.

Status codes: `200` resolved, `400` missing/invalid resolution or ObjectId,
`401` missing/invalid token, `403` not reporter/assignee/admin, `404` incident
not found, `409` invalid transition or incident is closed.

### `POST /api/v1/incidents/:id/close`

Closes a resolved incident. Optional body: `{ "note": "Verified with support" }`.
The server sets `closedAt` and appends status history. Closed incidents are
immutable through normal update operations.

Response (`200 OK`) returns the updated `data.incident`.

Status codes: `200` closed, `400` invalid body/ObjectId, `401` missing/invalid
token, `403` not reporter/assignee/admin, `404` incident not found, `409`
incident is not resolved or is already closed.

### Incident history and reopening

Creation appends an initial `null` → `open` status history entry. Each successful
transition appends a new entry with authenticated `changedBy` and timestamp.
Investigation notes are append-only and carry authenticated authorship. There
is no history deletion endpoint. Reopening a resolved incident archives the
previous resolution and its resolved/reopened timestamps in `resolutionHistory`,
then clears the current `resolution` and `resolvedAt` for a fresh resolution.
The status and resolution history remain available after closing.

## Activity timeline

The Activity API is authenticated and read-only. As with the existing
authenticated service, release, and incident read APIs, any authenticated user
can query the shared timeline; the API does not provide per-user or per-entity
visibility isolation.

Activity responses use `data.activity` for a single record and
`data.activities` plus `data.pagination` for a list. A record has this shape:

```json
{
  "id": "activity-id",
  "actor": "user-id",
  "action": "incident.resolved",
  "entityType": "incident",
  "entityId": "incident-id",
  "entityName": "INC-20261217-1A2B3C4D5E6F",
  "description": "Incident resolved",
  "metadata": {
    "fromStatus": "investigating",
    "toStatus": "resolved"
  },
  "createdAt": "2026-12-17T00:00:00.000Z"
}
```

`actor` is `null` for a future system-generated activity without a user actor.
Activity entries are generated by backend business services; clients cannot
supply their actor, timestamp, action, entity, description, or metadata.

### `GET /api/v1/activity`

Returns the shared timeline sorted by `createdAt` descending (with a stable
identifier tie-breaker). Query parameters:

| Parameter | Default | Rules |
| --- | --- | --- |
| `page` | `1` | Integer from 1 to 100,000 |
| `limit` | `20` | Integer from 1 to 100 |
| `action` | — | One of the event identifiers below |
| `entityType` | — | `user`, `service`, `release`, or `incident` |
| `entityId` | — | Entity ObjectId |
| `actor` | — | Actor User ObjectId |
| `startDate` | — | ISO 8601 date-time with timezone; inclusive lower bound |
| `endDate` | — | ISO 8601 date-time with timezone; inclusive upper bound |

`startDate` must not be later than `endDate`.

Example: `GET /api/v1/activity?entityType=incident&action=incident.resolved&page=1&limit=20`

Response (`200 OK`) returns `data.activities` and pagination metadata:
`page`, `limit`, `total`, `totalPages`, `hasNextPage`, and `hasPreviousPage`.

Status codes: `200` success, `400` invalid query values or date range, `401`
missing/invalid token.

### `GET /api/v1/activity/:id`

Returns a single activity in `data.activity`.

Status codes: `200` success, `400` malformed ObjectId, `401` missing/invalid
token, `404` activity not found.

There are no Activity `POST`, `PATCH`, or `DELETE` endpoints. Attempts to use
those routes return `404`.

### Event catalog

The server attempts to record these actions after successful operations.
Activity writes are best-effort; see the failure semantics below.

- Authentication: `auth.registered`, `auth.logged_in`
- Services: `service.created`, `service.updated`, `service.archived`;
  `service.deleted` is retained for historical records
- Releases: `release.created`, `release.updated`,
  `release.checklist_updated`, `release.evaluated`,
  `release.status_changed`, `release.deployed`
- Incidents: `incident.created`, `incident.updated`, `incident.assigned`,
  `incident.status_changed`, `incident.note_added`, `incident.resolved`,
  `incident.closed`

Login failures are not recorded. The activity service validates that each action
matches its entity type. Metadata is filtered through action-specific schemas;
only allowlisted fields and values are stored. Passwords and password hashes,
JWTs, tokens, secrets, authorization headers, login payloads, incident note
text, and resolution text are not copied into activity metadata.

Activity records are append-only through normal application operations: there
are no update/delete services or routes, activity fields are immutable, and
ordinary Mongoose delete operations are rejected. This is application-level
protection, not cryptographic tamper-proofing. Database administrators with
direct database access can still alter records unless separate database-level
controls are configured.

Business mutations and their activity inserts are separate MongoDB writes and
are not transactionally atomic in the current deployment configuration. Domain
operations take priority: if an activity write fails, the operation still
succeeds and the failure is logged. Its timeline entry may be missing.
