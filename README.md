# StudySpace

StudySpace uses PostgreSQL 13 or later. The backend creates its tables and default timer settings on startup.

## Run locally

1. Create an empty PostgreSQL database. Give the backend role permission to create tables in the target schema.
2. Copy `backend/.env.example` to `backend/.env` and set `DATABASE_URL` and `JWT_SECRET`.
3. In `backend`, run `npm ci` and then `npm start`.
4. In a separate terminal, run `npm ci` and then `npm start` from `frontend`. The dev server connects to `http://localhost:5000` by default.

For a hosted deployment, set `DATABASE_URL` in the backend environment to the provider's PostgreSQL connection string. For the frontend, set `REACT_APP_API_URL` to the backend's public origin before building. Socket.IO uses the same origin by default. Set `REACT_APP_SOCKET_URL` when the WebSocket service uses a different origin.

An empty PostgreSQL database requires users to register again. If you have a MongoDB export or backup, retain it for a separate import that preserves IDs and their relationships.
