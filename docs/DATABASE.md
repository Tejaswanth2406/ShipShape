# Database

MongoDB is the primary data store. The initial collections are:

- `users`
- `services`
- `releases`
- `incidents`
- `activities`
- `refreshTokens` when refresh-token sessions are implemented

MongoDB references are used for independently managed entities. Checklist items are embedded in release documents because they belong to the release.

## Service

The `services` collection uses the `Service` Mongoose model:

| Field | Type | Constraints |
| --- | --- | --- |
| `name` | String | Required, trimmed, 2–120 characters |
| `slug` | String | Required, lowercase, unique, normalized URL-safe slug |
| `description` | String | Optional, trimmed, maximum 2,000 characters |
| `repositoryUrl` | String | Optional HTTP/HTTPS URL without embedded credentials |
| `owner` | String | Optional trimmed team/owner label, maximum 120 characters |
| `status` | String | `active` or `archived`; defaults to `active` |
| `isArchived` | Boolean | Defaults to `false`; true when created or updated with `status: archived`, or archived through the admin endpoint |
| `createdBy` | ObjectId | Required reference to `User` |
| `createdAt`, `updatedAt` | Date | Automatically maintained timestamps |

Indexes:

- Unique index on `slug`.
- Compound index on `{ status: 1, createdAt: -1, _id: -1 }` for filtered,
  newest-first service listing.

Setting a service's status to `archived`, including through the admin
`DELETE /api/v1/services/:id` endpoint, sets `isArchived` to `true`. Archived
services cannot be updated or reactivated, and the DELETE endpoint never removes
the document. Existing releases, incidents, and activity references remain
resolvable. Normal service lists and new release/incident forms omit archived
services. Requesting `status=archived` explicitly includes archived entries.
Repeated archive attempts return `409 Conflict`.

## Release

The `releases` collection uses the `Release` Mongoose model. `service` is a
required reference to `Service`; `createdBy` is a required reference to `User`.
Service, Release, and User documents have Mongoose timestamps.

| Field | Type | Constraints |
| --- | --- | --- |
| `service` | ObjectId | Required reference to `Service` |
| `version` | String | Required, trimmed, 1–100 characters |
| `description` | String | Optional, trimmed, maximum 2,000 characters |
| `status` | String | `draft`, `in_progress`, `ready`, `blocked`, `deployed`, or `cancelled`; defaults to `draft` |
| `createdBy` | ObjectId | Required reference to `User` |
| `checklist` | Embedded documents | See Checklist item below |
| `blockers` | Embedded documents | See Blocker below |
| `readiness` | Embedded document | Score, readiness status, evaluation time, and summary |
| `createdAt`, `updatedAt` | Date | Automatically maintained timestamps |

Indexes:

- Unique compound index on `{ service: 1, version: 1 }` prevents duplicate
  versions for one service.
- Compound index on `{ status: 1, createdAt: -1, _id: -1 }` supports status
  filtering and stable newest-first pagination.
- Compound index on `{ service: 1, createdAt: -1 }` supports service filtering.

### Embedded checklist item

Checklist items are stored inside their Release and are not separate
collections. They have Mongoose-generated `_id` values and contain:

- `title`: required, trimmed, 1–200 characters.
- `description`: optional, trimmed, up to 1,000 characters.
- `required`: boolean, defaults to `true`.
- `status`: `pending`, `passed`, or `failed`; defaults to `pending`.
- `notes`: optional, trimmed, up to 1,000 characters.
- `updatedBy`: optional reference to `User`, assigned by the server.
- `updatedAt`: date, maintained by the server.

### Embedded blocker

Blockers are stored inside their Release. They have Mongoose-generated `_id`
values and contain:

- `title`: required, trimmed, 1–200 characters.
- `description`: optional, trimmed, up to 1,000 characters.
- `severity`: required `low`, `medium`, `high`, or `critical`.
- `status`: `open` or `resolved`; defaults to `open`.
- `createdBy`: required reference to `User`, assigned by the server.
- `resolvedBy` and `resolvedAt`: set by the server when resolved.

### Readiness and lifecycle

Readiness is stored separately from lifecycle `status` and is recalculated on
checklist/blocker changes and explicit evaluation. Its score is
`round(passed checks / total checks * 100)`; an empty checklist scores zero and
is not ready. Every required check must pass and there must be no open critical
blocker. Optional checks and non-critical blockers do not independently block
readiness.

Lifecycle transitions are controlled in the service layer:

- `draft` → `in_progress` or `cancelled`
- `in_progress` → `ready`, `blocked`, or `cancelled`
- `blocked` → `in_progress` or `cancelled`
- `ready` → `deployed`, `in_progress`, or `cancelled`
- `deployed` and `cancelled` are terminal

The `ready` transition requires passing readiness conditions. If checklist or
blocker changes invalidate readiness while a Release is in `ready`, the service
layer returns its lifecycle status to `in_progress`. Archiving a Service does
not remove or rewrite its Release references. New releases cannot be created
for a Service whose status is `archived` or whose `isArchived` flag is true.

## Incident

The `incidents` collection uses the `Incident` Mongoose model. Each incident
references a required `Service`, an authenticated reporter (`User`), and
optionally a `Release` belonging to that same Service and an assignee (`User`).
Mongoose timestamps maintain `createdAt` and `updatedAt`.

| Field | Type | Constraints |
| --- | --- | --- |
| `incidentNumber` | String | Required unique `INC-YYYYMMDD-<12 uppercase hex>` reference, generated by the server |
| `title` | String | Required, trimmed, 1–200 characters |
| `description` | String | Required, trimmed, 1–5,000 characters |
| `service` | ObjectId | Required reference to `Service` |
| `release` | ObjectId | Optional reference to `Release`; must belong to `service` |
| `severity` | String | Required: `low`, `medium`, `high`, or `critical` |
| `status` | String | `open`, `investigating`, `monitoring`, `resolved`, or `closed`; defaults to `open` |
| `reportedBy` | ObjectId | Required reference to `User`, set from the authenticated identity |
| `assignedTo` | ObjectId | Optional reference to an eligible `User` |
| `resolution` | String | Optional, trimmed, maximum 4,000 characters |
| `resolvedAt`, `closedAt` | Date | Set by the service during valid lifecycle transitions |
| `statusHistory` | Embedded documents | Append-only status transitions; see below |
| `investigationNotes` | Embedded documents | Append-only notes; see below |
| `resolutionHistory` | Embedded documents | Prior resolution details preserved when reopening |

Indexes:

- Unique index on `incidentNumber`.
- `{ service: 1, createdAt: -1 }` for service filtering and newest-first
  retrieval.
- `{ release: 1, createdAt: -1 }` for release filtering.
- `{ severity: 1, status: 1, createdAt: -1 }` for severity/status filters.
- `{ assignedTo: 1, status: 1, createdAt: -1 }` for assignment/status filters.
- `{ reportedBy: 1, createdAt: -1 }` for reporter lookup.

### Embedded status history

Each entry has a Mongoose-generated `_id`, `fromStatus` (null for the initial
entry), `toStatus`, authenticated `changedBy` (`User` reference), `changedAt`,
and an optional note. Creation records the initial `null` → `open` event.
Every successful transition appends a new entry. Clients cannot supply or
modify these records, and there is no history deletion operation.

### Embedded investigation notes

Each note has a Mongoose-generated `_id`, required trimmed `content` (1–4,000
characters), authenticated `author` (`User` reference), and server-generated
`createdAt`. Notes are appended and retained after resolution or closure.

### Embedded resolution history

When a resolved incident is reopened, the current resolution, its `resolvedAt`,
the reopening timestamp, and authenticated reopening user are appended to
`resolutionHistory`. The current `resolution` and `resolvedAt` are then cleared
so the incident can be resolved afresh. Historical resolution data remains
available after reopening and closure.

### Incident lifecycle and deletion protection

Allowed transitions are `open` → `investigating`; `investigating` →
`monitoring` or `resolved`; `monitoring` → `investigating` or `resolved`;
`resolved` → `closed` or `investigating`; and no transitions from `closed`.
Resolving requires a non-empty resolution. Closing is only allowed from
`resolved`. Closed incidents cannot be modified through normal operations.
Transition validation and history writes occur in the service layer.

Archiving a Service does not delete or rewrite its Incident references. New
incidents cannot be created for a Service whose status is `archived` or whose
`isArchived` flag is true. Neither Incidents nor Releases are cascade-deleted.

## Activity

The `activities` collection uses the `Activity` Mongoose model. Activity
documents reference an optional actor (`User`) and identify the affected entity
by its type and ObjectId. `entityId` intentionally is not a MongoDB foreign key
because the activity catalog spans entity types. Archived services are retained,
so existing service activity continues to resolve to the service detail page.

| Field | Type | Constraints |
| --- | --- | --- |
| `actor` | ObjectId | Optional reference to `User`; absent for system-generated events |
| `action` | String | Required identifier from the centralized activity event catalog |
| `entityType` | String | Required: `user`, `service`, `release`, or `incident` |
| `entityId` | ObjectId | Required identifier of the affected entity |
| `entityName` | String | Required, trimmed, 1–200 characters |
| `description` | String | Required, trimmed, 1–500 characters |
| `metadata` | Mixed object | Optional data filtered by action-specific allowlists before persistence |
| `createdAt` | Date | Required, server-generated, immutable in the Mongoose schema |

Indexes:

- `{ createdAt: -1 }` for newest-first timeline reads.
- `{ actor: 1, createdAt: -1 }` for actor filtering.
- `{ entityType: 1, entityId: 1 }` for entity filtering.
- `{ action: 1, createdAt: -1 }` for event-type filtering.

### Event catalog and metadata policy

The supported actions are `auth.registered`, `auth.logged_in`, `service.created`,
`service.updated`, `service.archived`, the legacy `service.deleted`,
`release.created`,
`release.updated`, `release.checklist_updated`, `release.evaluated`,
`release.status_changed`, `release.deployed`, `incident.created`,
`incident.updated`, `incident.assigned`, `incident.status_changed`,
`incident.note_added`, `incident.resolved`, and `incident.closed`. The action
catalog also maps each action to its entity type.

The centralized activity service validates event/action pairing and uses a
separate allowlist schema for each action. Unknown metadata keys are omitted;
invalid values for allowlisted keys reject recording. Authentication
credentials and tokens are never recorded. Incident note and resolution text
are also excluded; event summaries and identifiers are used instead.

### Append-only behavior and limitations

Normal application code only inserts activity records through the centralized
activity service. There are no activity update/delete operations or API routes,
activity fields are immutable, and ordinary Mongoose delete operations are
rejected. This is application-level immutability, not cryptographic
tamper-proofing: a database administrator with direct database access can still
modify or remove records unless database-level access controls or immutable
storage are separately configured.

Domain mutations and activity inserts are separate writes and are not atomic
under the current database configuration. Domain operations take priority:
activity insertion failures are logged with the event action, entity type, and
error name, while the domain operation remains successful. The corresponding
timeline entry may therefore be missing.
