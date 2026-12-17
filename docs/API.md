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

## Services

All service endpoints require `Authorization: Bearer <accessToken>` before
service data is returned or mutated. Any authenticated member or admin can list,
view, create, and update services. Deleting services requires the `admin` role.

Service responses contain `id`, `name`, `slug`, optional `description`,
`repositoryUrl`, and `owner`, `status`, `createdBy`, `createdAt`, and
`updatedAt`. `owner` is a validated plain-text team/owner label, not an account
identity. The API derives `createdBy` from the authenticated user; it does not
accept creator IDs or client-generated slugs.

### `GET /api/v1/services`

Returns a paginated list, newest first. Query parameters:

| Parameter | Default | Rules |
| --- | --- | --- |
| `page` | `1` | Integer from 1 to 100,000 |
| `limit` | `20` | Integer from 1 to 100 |
| `search` | — | 1–100 characters; case-insensitive match against name and description |
| `status` | — | `active` or `archived` |

Example: `GET /api/v1/services?page=1&limit=20&search=payments&status=active`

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
or `archived`, default `active`).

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
`401` missing or invalid token, `404` service not found, `409` slug collision.

### `DELETE /api/v1/services/:id`

Admin only. Deletes the service and returns the deleted service in
`data.service` using the same service fields, with the message
`Service deleted successfully`.

Status codes: `200` deleted, `400` invalid ObjectId, `401` missing or invalid
token, `403` member role, `404` service not found.

**Temporary limitation:** deletion does not yet check for release or incident
references because those modules and models do not exist. Add those checks
before enabling dependent modules; no nonexistent collections are queried.
