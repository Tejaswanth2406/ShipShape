# Testing

Vitest is used for unit testing and Supertest is used for HTTP integration testing.

Tests should cover successful and unsuccessful behavior, authentication and authorization, validation, database operations and release readiness rules.

Run the backend test suite from the repository root with:

```sh
npm run test -w server
```

Activity API and cross-module event integration tests use an isolated
`MongoMemoryServer` database. They verify supported event recording, metadata
sanitization, authenticated read-only timeline filters, failed-operation
behavior, and event actors derived from authenticated server context.
