# CodeCollab

Separated full-stack architecture with a standalone **Express + Socket.IO + MongoDB** backend and a **Next.js 15** frontend.

## Structure

- `backend/` — Express REST API (`/api/auth`, `/api/rooms`, `/api/saveCode`, `/api/getCode`, `/api/execute`), Socket.IO real-time collaboration & WebRTC signaling server, and Mongoose models (`PORT=4000`).
- `frontend/` — Next.js 15 App Router frontend (`PORT=3000`) communicating with the backend via `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_SOCKET_URL`.

## Setup

1. Review `.env` files in both directories:
   - `backend/.env` — Set `MONGODB_URI`, `JWT_SECRET`, and `JUDGE0_API_KEY` (required for `/api/execute`).
   - `frontend/.env` — Configured with `NEXT_PUBLIC_API_URL=http://localhost:4000` and `NEXT_PUBLIC_SOCKET_URL=http://localhost:4000`.

2. Install dependencies in each project:
   ```bash
   npm run install:backend
   npm run install:frontend
   ```

3. Start the backend and frontend in separate terminals:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

4. Open [http://localhost:3000](http://localhost:3000).
