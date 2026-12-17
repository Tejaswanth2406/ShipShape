# ShipShape Architecture

ShipShape is a JavaScript MERN modular monolith.

## Request flow

Incoming HTTP request -> router -> middleware -> controller -> service -> Mongoose model -> MongoDB -> JSON response

Controllers must not contain database business logic. Services own application rules. Models define persistence and validation. Middleware handles cross-cutting concerns.

## Workspaces

- `client`: React and Vite frontend
- `server`: Express, Mongoose and Node.js API

## Backend modules

The backend is organized by feature modules: auth, users, services, releases, incidents and activity.

## Central activity timeline

The Authentication, Services, Releases, and Incidents business services record
supported events through `modules/activity/activity.service.js` after the
corresponding operation succeeds. Controllers pass the authenticated user ID
into business services; event actor identity is never read from request bodies.
The Activity service validates the centralized action/entity catalog and
sanitizes metadata with action-specific allowlists before inserting an
`Activity` document.

The Activity module exposes authenticated, read-only list and detail routes.
It has no public creation, update, or deletion routes. Future modules should add an event to `activity.constants.js`, define its
metadata allowlist, and call `recordActivityBestEffort` from the module's
business service only after persistence succeeds. Do not write Activity
documents from controllers or copy credentials, tokens, secrets, free-text
investigation notes, or resolution details into metadata.

Domain writes and activity inserts are separate MongoDB writes. Domain
operations take priority: activity failures are logged but do not roll back or
fail a successful domain operation, so a timeline entry may be missing. The
application does not claim transaction-level atomicity or cryptographic
tamper-proofing. Database administrators with direct database access can still
alter activity records.
