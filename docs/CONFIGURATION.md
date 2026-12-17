# Configuration

Copy `.env.example` to `.env` before running the application.

## Required variables

- `NODE_ENV`: Runtime environment
- `PORT`: Express port
- `MONGODB_URI`: MongoDB connection string
- `JWT_SECRET`: Secret used to sign access tokens
- `JWT_EXPIRES_IN`: Access token lifetime
- `CLIENT_URL`: Allowed frontend origin
- `LOG_LEVEL`: Pino log level

Never commit `.env` files or real credentials.
