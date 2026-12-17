# Configuration and deployment

Copy `.env.example` to `.env` before running the application.

## Server environment

Required server variables:

- `MONGODB_URI`: MongoDB connection string. Use a separate production database, such as a dedicated MongoDB Atlas database, rather than local development data.
- `CLIENT_URL`: Frontend HTTP(S) origin only, with no path, credentials, query, or fragment (for example, `https://shipshape.example.com`). A trailing slash is normalized away before CORS configuration.
- `JWT_SECRET`: At least 32 characters. In production, use a unique, randomly generated secret; known placeholder values are rejected.
- `JWT_EXPIRES_IN`: JWT lifetime in a positive duration format, such as `15m`.

Optional server variables and defaults:

- `NODE_ENV`: Defaults to `development`; set to `production` on Render.
- `PORT`: Defaults to `5000` locally. Render supplies this variable for the web service.
- `LOG_LEVEL`: Defaults to `info`.

Never commit `.env` files or real credentials. Do not reuse the example JWT secret in production.

## Frontend environment

- `VITE_API_BASE_URL`: Required for production builds. Set it to an absolute HTTPS API URL ending exactly in `/api/v1`, with no credentials, query, or fragment (for example, `https://shipshape-api.onrender.com/api/v1`). The Vite configuration rejects missing, malformed, or non-HTTPS production values before building. The value is compiled into public frontend assets and must not contain secrets. Local development defaults to `http://localhost:5000/api/v1`.

## Local development

From the repository root:

```sh
npm ci
docker compose up -d
npm run dev
```

The root `.env.example` contains local server settings. The client example is in `client/.env.example`.

## Vercel frontend

Configure the Vercel project to use the repository root as its Root Directory:

- Install command: `npm ci`
- Build command: `npm run build --workspace=client`
- Output directory: `client/dist`
- Environment variable: `VITE_API_BASE_URL=https://<render-service>.onrender.com/api/v1`

The `vercel.json` rewrite sends client-side routes to `index.html`, so direct navigation and refreshes continue to work. Set the server's `CLIENT_URL` to the exact Vercel production origin. Vercel preview deployments require a matching allowed origin if they need to call the production API.

## Render backend

Configure a Node web service with the repository root as its Root Directory:

- Build command: `npm ci`
- Start command: `npm run start --workspace=server`
- Node version: `22.12.0` or newer (the root `engines` field requires this).
- Set `NODE_ENV=production`, `MONGODB_URI`, `CLIENT_URL`, `JWT_SECRET`, and `JWT_EXPIRES_IN` in the Render environment. Set `LOG_LEVEL` as needed; `PORT` is supplied by Render.

Render's [web-service documentation](https://render.com/docs/web-services) describes its load balancer terminating TLS and forwarding requests to the service, but does not prescribe an Express hop count. For this direct Render deployment, production Express trusts one proxy hop so `express-rate-limit` can key requests by the client IP. This is deliberately not unrestricted `trust proxy: true`; Express [warns](https://expressjs.com/en/guide/behind-proxies.html) that proxy trust must match the actual network topology. If another proxy is added, verify the forwarded-header chain and adjust the trusted hop count. The current rate limiter uses its default in-memory store, so its counts are not shared across multiple service instances.

## Verification commands

```sh
npm run lint -w client
npm run build -w client
npm run test -w server
npm ls --depth=0 --workspaces
```

For a local production build, provide a valid HTTPS `VITE_API_BASE_URL`; the build intentionally fails if it is missing, malformed, or not HTTPS.

Never commit `.env` files or real credentials.
