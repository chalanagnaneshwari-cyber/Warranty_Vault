# Deployment Guide (No-Error Setup)

This project is deployment-ready in two modes:

## Option A (Recommended): One service (Render) — frontend + backend together
The Express server serves the built React app (`dist/`) and the API.

### 1. MongoDB Atlas
1. Create a free MongoDB Atlas cluster.
2. Create DB user/password.
3. Network Access: allow Render IPs / `0.0.0.0/0` (for demo).
4. Copy connection string (MONGODB_URI).

### 2. Deploy on Render (Web Service)
- Repo root: this project
- Build command:
  ```bash
  npm run install:all && npm run build
  ```
- Start command:
  ```bash
  node server.js
  ```
- Health check path: `/api/health`

### 3. Render environment variables
```env
NODE_ENV=production
PORT=5000
MONGODB_URI=<your_atlas_uri>
JWT_SECRET=<long_random_secret>
CORS_ORIGIN=https://<your-render-app>.onrender.com
CLIENT_URL=https://<your-render-app>.onrender.com
COOKIE_SECURE=true
SEED_SAMPLES=true
SHOW_RESET_LINK=false
REMINDERS_ENABLED=true

# Gmail SMTP (use App Password)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=warrantyvault.alerts@gmail.com
SMTP_PASS=<gmail_app_password>
SMTP_FROM=WarrantyVault <warrantyvault.alerts@gmail.com>
```

### 4. Verify
- Open `https://<your-render-app>.onrender.com`
- Check `https://<your-render-app>.onrender.com/api/health` returns `{ "status": "ok", "database": "connected" }`
- Register/login, add product, upload bill, test reminder email.

## Option B: Split deploy (Vercel frontend + Render backend)
Use this if you want separate hosting.

### Backend (Render)
- Root directory: `server`
- Build command: `npm install`
- Start command: `npm start`
- Env vars:
  - `NODE_ENV=production`
  - `MONGODB_URI=...`
  - `JWT_SECRET=...`
  - `CORS_ORIGIN=https://<your-vercel-app>.vercel.app`
  - `CLIENT_URL=https://<your-vercel-app>.vercel.app`
  - `COOKIE_SECURE=true`
  - `COOKIE_SAMESITE=none`
  - SMTP vars (same as above)

### Frontend (Vercel)
- Root directory: project root
- Build command: `npm run build`
- Output: `dist`
- Env var:
  - `VITE_API_URL=https://<your-render-api>.onrender.com`

`vercel.json` is included for SPA routing.

## Local "deployment-like" production run (no error check)
```bash
npm run install:all
npm run build
node server.js
```
Open `http://localhost:5000` and test `/api/health`.

## Notes
- Gmail requires a **Gmail App Password** (normal password gives 534 error).
- Uploaded bill files are stored on server disk (`server/uploads`). For permanent cloud file storage, use S3/Cloudinary (optional enhancement).
- Reminder emails run while backend is running (startup + every 6 hours).
