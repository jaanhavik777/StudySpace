# StudySpace

StudySpace uses PostgreSQL 13 or later. The backend creates its tables and default timer settings on startup.

## Run locally

1. Create an empty PostgreSQL database. Give the backend role permission to create tables in the target schema.
2. Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` and `JWT_SECRET`.
3. In `backend`, run `npm ci` and then `npm start`.
4. In a separate terminal, run `npm ci` and then `npm start` from `frontend`. The dev server connects to `http://localhost:5000` by default.

For a hosted deployment, set `DATABASE_URL` in the backend environment to the provider's PostgreSQL connection string. For the frontend, set `REACT_APP_API_URL` to the backend's public origin before building. Socket.IO uses the same origin by default. Set `REACT_APP_SOCKET_URL` when the WebSocket service uses a different origin.

An empty PostgreSQL database requires users to register again. If you have a MongoDB export or backup, retain it for a separate import that preserves IDs and their relationships.

## Authentication configuration

Set `JWT_SECRET` to a random secret with at least 32 bytes before starting the backend. Generate one with `node -p "require('node:crypto').randomBytes(32).toString('hex')"` and save it in `backend/.env` locally or the backend service's environment in production. The signing secret must stay server-side.

Sessions expire after seven days. Users with sessions issued before expiration was enforced must sign in again after deployment.
