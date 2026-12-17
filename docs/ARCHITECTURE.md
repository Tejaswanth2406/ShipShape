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
