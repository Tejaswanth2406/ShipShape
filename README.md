# ShipShape

**A release and service operations management platform built with the MERN stack.**

ShipShape is a full-stack web application designed to bring service management, software release coordination, and incident tracking into one centralized workspace.

It provides teams with a structured way to manage their services, monitor release readiness, track incidents, and review operational activity through a unified dashboard.

**Live Demo:** https://shipshape-rouge.vercel.app/

**Backend API:** https://shipshape-api.onrender.com/

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Application Architecture](#application-architecture)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Configuration](#environment-configuration)
- [Running the Application](#running-the-application)
- [API Overview](#api-overview)
- [Screenshots and Demonstration](#screenshots-and-demonstration)
- [AI-Assisted Development with Code0](#ai-assisted-development-with-code0)
- [Testing and Validation](#testing-and-validation)
- [Deployment](#deployment)
- [Limitations and Future Improvements](#limitations-and-future-improvements)
- [Author](#author)

---

## Overview

Modern software teams often manage services, releases, and incidents across separate tools. This can make it difficult to maintain visibility into operational status and coordinate development activities.

ShipShape addresses this by bringing these workflows together in a single application.

The platform provides:

- A centralized overview of operational activity.
- Service registration and lifecycle management.
- Release planning and readiness tracking.
- Incident reporting, assignment, investigation, and resolution.
- An activity timeline for reviewing recorded operations.
- Authentication and role-based access control.

The application follows a client-server architecture, with a React frontend communicating with a REST API backed by Node.js, Express, and MongoDB.

## Features

### 1. Authentication and Access Control

- User login and authentication.
- JWT-based authentication.
- Protected application routes.
- Role-aware access to administrative operations.
- Persistent authentication state.
- Secure handling of authenticated API requests.

### 2. Dashboard and Overview

- Centralized operational overview.
- Summary of service, release, and incident information.
- Release readiness visibility.
- Activity overview and operational context.
- Clear empty, loading, and error states.

### 3. Service Management

- Create and register services.
- View registered services.
- Access individual service details.
- Update service information.
- Manage service ownership and status.
- Associate repository URLs with services.
- Restrict service deletion to authorized administrators.

### 4. Release Management

- Create and manage software releases.
- Associate releases with registered services.
- View release details and status.
- Track release readiness.
- Manage release checklists and blockers.
- Review release-related operational information.

### 5. Incident Management

- Create and track incidents.
- Associate incidents with services and releases.
- View incident details.
- Assign incidents.
- Add investigation notes.
- Update incident information.
- Record resolutions and track incident history.

### 6. Activity Timeline

- Review recorded application activity.
- View operational changes in chronological context.
- Filter supported activity records.
- Navigate to associated application entities.

### 7. User Interface

- Responsive application layout.
- Desktop and mobile navigation.
- Reusable UI components.
- Consistent design tokens and styling.
- Status badges, cards, forms, and notifications.
- Loading indicators and error handling.

---

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React 19, JavaScript |
| Build Tool | Vite 8 |
| Styling | CSS |
| Routing | React Router 7 |
| Icons | Lucide React |
| HTTP Client | Axios |
| Backend | Node.js, Express 5 |
| Database | MongoDB |
| ODM | Mongoose |
| Authentication | JSON Web Tokens (JWT) |
| Testing | Vitest |
| Frontend Linting | Oxlint |
| Frontend Browser Validation | Playwright |
| Version Control | Git, GitHub |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |

---

## Application Architecture

ShipShape follows a client-server architecture.

The frontend is responsible for the user interface, navigation, authentication state, and interaction with the backend API.

The backend exposes REST API endpoints, handles authentication and authorization, processes application requests, and interacts with MongoDB through Mongoose.

### Architecture Diagram

```text
                   USER
                    |
                    v
          React Application (Vite)
                    |
          React Router / UI Layer
                    |
          Authentication Context
                    |
              Axios Client
                    |
             HTTPS Requests
                    |
                    v
          Express REST API Server
                    |
          Authentication Middleware
                    |
          Authorization / Validation
                    |
          Application Controllers
                    |
              Mongoose Models
                    |
                    v
                MongoDB
```

### Deployment Architecture

```text
             USER / BROWSER
                    |
                    v
              Vercel CDN
                    |
              React Frontend
                    |
             HTTPS API Requests
                    |
                    v
              Render Server
                    |
             Express REST API
                    |
                    v
                 MongoDB
```

The frontend and backend are deployed independently. The frontend communicates with the backend through a configurable API base URL.

---

## Project Structure

The repository uses npm workspaces to organize the frontend and backend.

```text
ShipShape/
│
├── client/
│   ├── public/
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   ├── incidents/
│   │   │   ├── releases/
│   │   │   └── services/
│   │   │
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layout/
│   │   ├── pages/
│   │   ├── services/
│   │   └── utils/
│   │
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   └── server.js
│   │
│   ├── tests/
│   └── package.json
│
├── docs/
│   └── API.md
│
├── PROMPTS.md
├── package.json
├── package-lock.json
├── vercel.json
└── README.md
```

*The structure above is a high-level representation; individual files may differ as the project evolves.*

---

## Getting Started

### Prerequisites

Install the following before running ShipShape locally:

- Node.js 22.12 or later.
- npm.
- MongoDB Atlas account or a local MongoDB instance.
- Git.

Verify your installations:

```bash
node --version
npm --version
git --version
```

### 1. Clone the Repository

```bash
git clone https://github.com/Tejaswanth2406/ShipShape.git
```

Navigate into the project:

```bash
cd ShipShape
```

### 2. Install Dependencies

Install all workspace dependencies from the repository root:

```bash
npm ci
```

### 3. Configure Environment Variables

Create the required environment files.

Backend:

```bash
server/.env
```

Frontend:

```bash
client/.env
```

Refer to the example environment files and the backend configuration for the required variables.

### 4. Configure MongoDB

Create a MongoDB database and obtain its connection URI.

The backend uses this connection string through `MONGODB_URI`.

Ensure the database user has the necessary permissions and that your MongoDB network access configuration allows connections from your development environment.

---

## Environment Configuration

### Backend: `server/.env`

Example configuration:

```env
NODE_ENV=development
PORT=5000

MONGODB_URI=mongodb://127.0.0.1:27017/shipshape

CLIENT_URL=http://localhost:5173

JWT_SECRET=replace_with_a_secure_random_secret
JWT_EXPIRES_IN=30d

LOG_LEVEL=info
```

For MongoDB Atlas, replace the local MongoDB URI with your Atlas connection string.

Generate a secure JWT secret. Never commit real credentials or production secrets to GitHub.

### Frontend: `client/.env`

```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
```

The frontend uses this variable to determine the backend API endpoint.

For production, configure the variable through the hosting provider's environment-variable settings and use the deployed HTTPS API URL.

**Important:** Variables prefixed with `VITE_` are exposed to the browser. Never store private credentials in frontend environment variables.

---

## Running the Application

ShipShape uses npm workspaces, so commands can be executed from the repository root.

### Start the Backend

```bash
npm run dev --workspace=server
```

### Start the Frontend

Open another terminal:

```bash
npm run dev --workspace=client
```

The frontend is available at:

```text
http://localhost:5173
```

The backend runs on the configured port, normally:

```text
http://localhost:5000
```

The API base path is:

```text
http://localhost:5000/api/v1
```

### Run Both Applications

If the root development script is configured for concurrent execution:

```bash
npm run dev
```

### Production Build

Build the frontend:

```bash
npm run build
```

Run the backend tests:

```bash
npm test
```

Run frontend linting:

```bash
npm run lint --workspace=client
```

---

## API Overview

The backend exposes versioned REST API endpoints under:

```text
/api/v1
```

The main application resources include:

| Resource | Purpose |
|---|---|
| Authentication | User authentication and session-related operations |
| Services | Service registration and management |
| Releases | Release planning and readiness management |
| Incidents | Incident tracking and resolution |
| Activity | Operational activity history |

The API uses JSON request and response payloads.

Authentication-protected endpoints require a valid JWT.

For endpoint details, request parameters, response structures, and authorization requirements, refer to:

[`docs/API.md`](docs/API.md)

---

## Screenshots and Demonstration

### Live Application

Visit the deployed application:

**https://shipshape-rouge.vercel.app/**

### Application Screenshots

Add actual screenshots from the deployed application to the repository under `docs/screenshots/`.

Suggested screenshots:

| Screenshot | Suggested File |
|---|---|
| Login page | `login.png` |
| Dashboard overview | `dashboard.png` |
| Service management | `services.png` |
| Release management | `releases.png` |
| Incident management | `incidents.png` |
| Activity timeline | `activity.png` |
| Mobile interface | `mobile.png` |

Once added, embed them in this section:

```markdown
![ShipShape Dashboard](docs/screenshots/dashboard.png)

![Service Management](docs/screenshots/services.png)

![Release Management](docs/screenshots/releases.png)

![Incident Management](docs/screenshots/incidents.png)

![Mobile Interface](docs/screenshots/mobile.png)
```

A short screen recording demonstrating login, dashboard navigation, service management, release workflows, and incident tracking would also be useful for reviewers.

---

## AI-Assisted Development with Code0

Code0, the AI development extension for Visual Studio Code, was used as an AI-assisted development tool during the development of ShipShape.

**Tool:** Code0 VS Code Extension

https://marketplace.visualstudio.com/items?itemName=frigga.code0

The development process used AI assistance to accelerate implementation, investigate issues, improve code structure, and validate workflows.

AI assistance was treated as a development aid rather than a replacement for engineering decisions. Generated changes were reviewed, tested, and refined during implementation.

### Specific Tasks Assisted by Code0

**1. Frontend Architecture and Authentication**

Used AI-assisted development to implement and organize:

- Axios-based API communication.
- Authentication context and token persistence.
- Login workflow.
- Protected application routes.
- Responsive application shell and navigation.

**2. Reusable UI Components**

Used Code0 to assist with the creation and refinement of reusable frontend components, including:

- Cards and form controls.
- Status badges.
- Modal and notification patterns.
- Shared styling and design tokens.
- Responsive layouts.

**3. Service Management Interface**

Used AI assistance to build and refine the service management workflow:

- Service listing and detail views.
- Service creation and editing forms.
- API integration.
- Administrative deletion permissions.
- Error and loading states.

**4. Release and Incident Workflows**

Used Code0 during the implementation and refinement of:

- Release management screens.
- Release readiness and checklist interactions.
- Incident creation and detail views.
- Incident assignment and investigation notes.
- Incident resolution and history workflows.

**5. Debugging, Documentation, and Validation**

Used AI assistance to investigate implementation issues, improve error handling, and support development verification.

This included:

- Resolving frontend integration issues.
- Reviewing API request and response handling.
- Refining pagination and error states.
- Preparing technical documentation.
- Running lint and production build checks.
- Performing browser-based navigation and responsive-layout checks.

### Human Review and Understanding

AI-generated suggestions were not accepted blindly.

Implementation decisions were reviewed against the existing API contracts and application behavior. Changes were tested through build, lint, and browser verification where applicable.

The goal was to use AI to improve development efficiency while maintaining an understanding of the architecture, implementation, and trade-offs involved.

---

## Testing and Validation

The project includes backend tests and frontend development validation.

### Backend

The backend uses Vitest for its test suite.

Run:

```bash
npm test
```

### Frontend

Run linting:

```bash
npm run lint --workspace=client
```

Create a production build:

```bash
npm run build --workspace=client
```

### Browser Validation

Browser-based smoke checks were performed using isolated API fixtures to verify:

- Sign-in navigation.
- Dashboard rendering and empty states.
- Primary navigation routes.
- Services, releases, incidents, and activity pages.
- Responsive mobile navigation.

These checks used temporary test fixtures and did not insert mock data into the production application.

**Verification status at the documented development checkpoint:**

| Check | Result |
|---|---|
| Frontend lint | Passed |
| Frontend production build | Passed |
| Browser smoke checks | Passed with isolated API fixtures |
| Live backend integration | Not verified as part of those browser checks |

---

## Deployment

ShipShape is deployed using separate frontend and backend hosting services.

### Frontend — Vercel

The React application is deployed through Vercel.

Production build configuration:

| Setting | Value |
|---|---|
| Framework | Vite |
| Root Directory | `./` |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | `client/dist` |

Environment variable:

```env
VITE_API_BASE_URL=https://shipshape-api.onrender.com/api/v1
```

### Backend — Render

The Node.js and Express backend is deployed through Render.

Build command:

```bash
npm ci
```

Start command:

```bash
npm start --workspace=server
```

Configure the required backend environment variables in the Render dashboard.

Set `CLIENT_URL` to the production frontend origin.

### Database — MongoDB

MongoDB is used for persistent application data.

The database connection is configured through the backend's `MONGODB_URI` environment variable.

---

## Limitations and Future Improvements

Potential areas for further development include:

- More comprehensive automated frontend tests.
- Expanded end-to-end integration testing against the deployed backend.
- More detailed operational analytics and reporting.
- Advanced release dependency visualization.
- Additional incident metrics and response-time tracking.
- Expanded audit and activity filtering.
- More granular permission management.
- Improved production monitoring and observability.

These are potential improvements and should not be interpreted as currently implemented features.

---

## Author

**Tejaswanth Surisetty**

Computer Science and Engineering  
GITAM University

- GitHub: https://github.com/Tejaswanth2406
- LinkedIn: https://www.linkedin.com/in/tejaswanth-surisetty-590322312/
- Portfolio: https://tejaswanth2406.github.io/Portfolio/

---

## License

Add the appropriate license information here if the repository includes a license file.

---

**ShipShape — Bringing services, releases, and incidents together.**
