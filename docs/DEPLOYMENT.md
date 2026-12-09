
# WarrantyVault Deployment Guide

## Hosting Architecture

- Frontend: React + Vite
- Backend: Node.js + Express
- Database: MongoDB Atlas
- Hosting: Render (single web service)

## 1. MongoDB Atlas

1. Create a free MongoDB Atlas cluster.
2. Create a database user and password.
3. Allow network access from Render (`0.0.0.0/0` for this demo).
4. Copy the MongoDB connection string.

## 2. Deploy on Render

1. Connect the WarrantyVault GitHub repository.
2. Select the project root as the service directory.
3. Render reads the settings from `render.yaml`.
4. Add the environment variables listed below.
5. Deploy the service.

## 3. Environment Variables

- `MONGODB_URI` – MongoDB Atlas connection string
- `JWT_SECRET` – generated securely by Render
- `CLIENT_URL` – your Render application URL
- `SMTP_HOST` – smtp.gmail.com
- `SMTP_PORT` – 587
- `SMTP_SECURE` – false
- `SMTP_USER` – Gmail address used for reminders
- `SMTP_PASS` – Gmail App Password
- `SMTP_FROM` – sender name and Gmail address

## 4. Verify Deployment

Open:

`https://your-app.onrender.com/api/health`

Expected response should show:

- status: ok
- database: connected

Then test registration, login, product creation, bill upload, and reminder emails.

## Important Note

Render's local filesystem may be temporary. Uploaded bills can be lost when the service restarts or redeploys. Persistent cloud file storage is a future enhancement.
