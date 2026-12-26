# GameVerse account system — setup

This update keeps the original React/Vite arcade and adds a separate Express + MongoDB API.

## 1. Install frontend and backend packages (Windows PowerShell)

From the project root:

```powershell
npm install
cd server
npm install
```

## 2. Configure MongoDB and JWT

1. Create a MongoDB Atlas database and a database user.
2. In `server`, copy `.env.example` to `.env`.
3. Set `MONGODB_URI` to your Atlas connection string.
4. Set `JWT_SECRET` to a long random secret. Do not share it or commit `.env`.
5. Set `CLIENT_URL=http://localhost:5173` for local development.

## 3. Run locally (two terminals)

Terminal 1, from `gameverse/server`:

```powershell
npm run dev
```

Terminal 2, from the project root:

```powershell
npm run dev
```

Open the Vite URL. The frontend defaults to `http://localhost:5000` for the API.

## 4. Deploy the backend

Deploy the `server` folder as a Node.js service on a host that supports persistent Node processes. Set these environment variables in that host:

- `MONGODB_URI`
- `JWT_SECRET`
- `CLIENT_URL` (your exact Vercel website origin, e.g. `https://your-project.vercel.app`)
- `PORT` (usually supplied automatically by the host)

The backend health endpoint is `/api/health`.

## 5. Point Vercel frontend to backend

In Vercel Project Settings → Environment Variables, add:

- Name: `VITE_API_URL`
- Value: your deployed backend base URL, with no trailing slash (e.g. `https://your-api-host.example`)

Redeploy the frontend after saving the variable.

## Included account features

- Signup and login with email/password
- bcrypt password hashing, JWT sessions, protected API endpoints and login rate limiting
- Player profile editing (username, bio, HTTPS avatar URL)
- XP, levels, daily reward, recent game activity and milestone achievements
- Game activity history and a result endpoint for recording wins/losses/draws

## Important current scope

- Game launches are recorded as played and grant 5 XP. The game components have not yet been instrumented to automatically report every win/loss/draw, so the win/loss counters stay unchanged until that result event is wired into each game.
- Avatar support currently accepts an HTTPS image URL; direct image upload/storage is not configured.
- Password reset/email verification and remote multiplayer are not part of this account-system update.
- Do not put MongoDB credentials or JWT secrets in frontend variables. Only `VITE_API_URL` belongs in the frontend.
