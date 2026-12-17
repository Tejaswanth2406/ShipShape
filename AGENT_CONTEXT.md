# ShipShape — Shared Agent Context

## Project
ShipShape is a MERN-based Release Readiness and Incident Management Platform.

## Required Stack
- MongoDB
- Express.js
- React.js
- Node.js
- Mongoose
- JavaScript ES Modules
- npm workspaces

## Architecture
- Modular monolithic backend.
- React frontend and Express backend are separate workspaces.
- MongoDB is the primary database.
- Backend follows routes, middleware, controllers, services and models.
- Centralized error handling and structured logging.

## Project Constraints
- Never replace any required MERN technology.
- Do not introduce Python, Rust, uv or unnecessary runtimes.
- Preserve existing npm workspace configuration.
- Preserve package-lock.json consistency.
- Do not move client/ into .github/.
- Do not overwrite existing configuration without inspection.
- Do not generate unnecessary files.
- Verify changes by executing tests and commands.

## Current Development Status
Step 1: Project architecture and directory planning completed.

Step 2: Backend establishment pending implementation.

Initial repository inspection completed. Existing root npm workspaces, frontend package configuration, backend package configuration, MongoDB Docker configuration and environment template have been identified.

No backend implementation changes have been made yet.

## Development Rule
Inspect before editing. Plan before implementing. Test before accepting. Document actual results.

All agents must read this file and inspect the current repository before modifying code.