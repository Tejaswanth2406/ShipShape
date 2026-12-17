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
