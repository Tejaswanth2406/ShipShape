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

Service deletion currently does not check release or incident references because
those models are not implemented yet. Add reference checks in the service layer
before those dependent modules are introduced.
