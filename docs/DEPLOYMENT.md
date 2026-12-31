
# PramaanVault Deployment Guide

## Hosting Architecture

- Frontend: React + Vite
- Backend: Node.js + Express
- Database: MongoDB Atlas
- Hosting: Render (single web service)

## 1. MongoDB Atlas

1. Create a free MongoDB Atlas cluster.
2. Create a database user with a strong password.
3. Configure network access to allow Render connections.
4. Copy the MongoDB connection string.
5. Add the database name `warrantyvault` to the connection string.

## 2. Deploy on Render

1. Push the project to GitHub.
2. Open https://render.com.
3. Create a new Blueprint or Web Service.
4. Connect the PramaanVault GitHub repository.
5. Select the project root as the service directory.
6. Configure the service using `render.yaml`.
7. Add the required environment variables.
8. Deploy the application.

## 3. Environment Variables

Configure these privately in Render:

| Variable | Value |
|---|---|
| NODE_ENV | production |
| MONGODB_URI | MongoDB Atlas connection string |
| JWT_SECRET | Strong generated secret |
| PORT | 5000 |
| CLIENT_URL | Your frontend URL (e.g. `https://your-app.vercel.app`, or your Render URL for single-service hosting) |
| CORS_ORIGIN | Same frontend URL(s) as `CLIENT_URL`, comma separated |
| COOKIE_SECURE | true |
| COOKIE_SAMESITE | `none` for split frontend/backend domains (Vercel + Render); `lax` only when both are on the exact same domain |
| SEED_SAMPLES | false |
| SHOW_RESET_LINK | false |
| REMINDERS_ENABLED | true |
| ADMIN_EMAIL | Your admin email |
| ADMIN_PASSWORD | Strong unique admin password |
| SMTP_HOST | smtp.gmail.com |
| SMTP_PORT | 587 |
| SMTP_SECURE | false |
| SMTP_USER | Your Gmail address |
| SMTP_PASS | Gmail App Password |
| SMTP_FROM | PramaanVault sender address |

Never commit actual passwords, database credentials or Gmail App Passwords to GitHub.

## 4. Admin Portal

The admin account is initialized by the backend using `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

Open:

`https://your-app.onrender.com/admin`

Use the configured admin credentials to sign in.

## 5. Verify Deployment

Open:

`https://your-app.onrender.com/api/health`

Confirm that the service and database are healthy. The response also includes
`cookie: { secure, sameSite }`; for a Vercel frontend calling this Render API it
must show `"secure": true, "sameSite": "none"`.

### Users can register but cannot sign in / log out immediately
This happens when the frontend and API are on different domains and the session
cookie is sent with `SameSite=Lax`. Chrome blocks that cookie on cross-site API
calls, so every user except someone opening the Render URL directly gets signed
out right away.

Fix on Render (Environment settings → edit and redeploy):
- `COOKIE_SAMESITE=none`
- `COOKIE_SECURE=true`
- `CLIENT_URL` and `CORS_ORIGIN` set to your exact Vercel URL (no trailing slash)
- `JWT_SECRET` set to a fixed long random value — do **not** regenerate it on every
  deploy, or every existing session becomes invalid.

If Chrome still denies third-party cookies (strict tracking protection or
incognito), users need to allow third-party cookies for the API domain, or allow
Chrome's "Related Website Sets"/first-party storage partitioning defaults.

Test:
- User registration and login.
- Product creation and editing.
- Bill uploads.
- Warranty status calculation.
- Gmail reminder delivery.
- Admin login and user management.

## Important Storage Note

Render's local filesystem may be temporary. Uploaded bill files stored on the server can be lost during redeployment or restart. Persistent object storage should be added for production use.
