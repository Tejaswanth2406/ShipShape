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
| `createdBy` | ObjectId | Required reference to `User` |
| `createdAt`, `updatedAt` | Date | Automatically maintained timestamps |

Indexes:

- Unique index on `slug`.
- Compound index on `{ status: 1, createdAt: -1, _id: -1 }` for filtered,
  newest-first service listing.

Service deletion is rejected with `409 Conflict` when a Release references that
service. Releases are not cascade-deleted.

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
layer returns its lifecycle status to `in_progress`. Service deletion checks
for Release references and returns a conflict rather than cascading.
