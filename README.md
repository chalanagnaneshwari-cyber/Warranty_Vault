# PramaanVault - Bill & Warranty Tracker (MERN)

PramaanVault is a full-stack MERN application that keeps purchase bills, warranties and
certificates together in one private place. It tracks expiry dates, shows colour-coded
status alerts, and emails reminders before coverage ends.

## Features

### User app
- Register, sign in, sign out, forgot password and reset password (HTTP-only JWT cookie + bcrypt).
- Private vaults: each user only sees their own products.
- Add / edit / delete products **or certificates** (switch record type in the form) with
  issue/purchase date, validity/warranty period (days / months / years), category,
  issuing authority/brand, store, fee/amount, notes and a photo or scan.
- Dedicated Certificates view, certificate-specific detail labels and expiry reminders.
- Change your profile photo and display name anytime from Profile & reminders (top-right
  avatar or settings icon); photos are uploaded through Multer and stored on the API server.
- Responsive layout tuned for phones from 360px to 480px wide, with light, dark and system themes.
- Bill and certificate images are resized in the browser, uploaded through Multer and stored on the API server.
- Warranty status: valid (green), expiring soon within 60 days (amber), expired (red),
  with a per-product coverage progress bar.
- Dashboard with summary cards, expiry timeline, warranty-health donut, "needs attention"
  list and category breakdown (Recharts).
- Search, filter (category / status) and sort (expiry / recency / name / purchase date).
- Per-user notification settings and real Gmail expiry reminders (default 9 / 2 / 1 days).
  The backend checks on startup and every 6 hours.

### Hidden admin portal
- Open it by **double-clicking the PramaanVault logo on the sign-in page**, or visit `/admin`.
- Separate admin sign-in that only accepts accounts with `role: "admin"`.
- Overview: user / product / admin / suspension counts, warranty health, tracked value,
  categories, system configuration, newest users and recent admin actions.
- Users: search, create user or admin, promote / demote admin, suspend / reactivate,
  reset a password, delete an account (and all of its products and bill files).
- Products: search / filter every vault product, see its owner and expiry status, delete.
- Activity: a persistent audit log of privileged actions (actor, action, target, time).
- Server guards: `requireAdmin` middleware, suspended sessions invalidated immediately,
  self-demotion / self-suspension / self-deletion blocked, and every admin route audited.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18 + Vite 6, React Router 7, Recharts, Lucide icons |
| Backend | Node.js + Express 4 |
| Database | MongoDB + Mongoose 8 |
| Auth | JWT in an HTTP-only cookie, bcrypt password hashing |
| Uploads | Multer (JPG / PNG / WebP, max 6 MB) |
| Email | Nodemailer (Gmail App Password / SMTP) |

## Quick Start

Requirements: Node.js 18+, MongoDB running locally (or a MongoDB Atlas URI).

```bash
# 1. Install dependencies
npm run install:all

# 2. Configure environment
copy server\.env.example server\.env
```

Edit `server/.env` with your local settings.

```bash
# 3. Start backend and frontend
npm run dev:all
```

- Frontend: http://localhost:5173
- API: http://localhost:5000
- Health check: http://localhost:5000/api/health

`npm run dev:all` starts both together. Vite proxies `/api` and `/uploads` to the API, so no CORS setup is needed in development.

Generate a JWT secret:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## Hidden Admin Portal

1. Make sure the backend is running.
2. Open the sign-in page (`http://localhost:5173`).
3. **Double-click the PramaanVault logo** in the left panel (or the small logo on mobile).
4. Sign in with the admin credentials from `server/.env`.

On startup the API calls `ensureAdminAccount()`:

- If `ADMIN_EMAIL` does not exist, it creates an admin using `ADMIN_PASSWORD`.
- If the email already exists, it promotes that account to `role: "admin"`.
- `ADMIN_EMAILS` can promote additional existing accounts.

Default local credentials (change them before deploying):

```text
Email:    admin@PramaanVault.app
Password: Admin@12345
```

To change the admin password, sign in to the admin portal, go to **Users**, and use the
key icon on the admin row. You can also set a new `ADMIN_PASSWORD` before the account is
first created. Passwords are always stored as bcrypt hashes.

Security notes:
- The admin UI is not linked from the public app; `/admin` is the only entry route.
- Every `/api/admin/*` route (except login/logout) requires `requireAuth` + `requireAdmin`.
- Suspended accounts are rejected at login and their existing sessions stop working.
- Admin mutations are written to the `auditlogs` collection.
- No admin could lock themselves out: self-demote, self-suspend and self-delete are blocked.

## Project Structure

```text
.
â”œâ”€â”€ index.html
â”œâ”€â”€ server.js                 # root entry: loads server/.env, starts the API
â”œâ”€â”€ package.json              # frontend scripts (dev, build, preview, dev:all)
â”œâ”€â”€ vite.config.js            # Vite dev server + /api and /uploads proxy
â”œâ”€â”€ vercel.json               # SPA rewrite for Vercel (split deploy)
â”œâ”€â”€ render.yaml               # Render blueprint (split deploy)
â”œâ”€â”€ docs/
â”‚   â”œâ”€â”€ PROJECT_PLAN.md       # idea, users, requirements, workflow (rubric 1)
â”‚   â”œâ”€â”€ DEPLOYMENT.md         # Render / Atlas / Vercel steps
â”‚   â””â”€â”€ ADMIN.md              # admin portal guide
â”œâ”€â”€ src/                      # React app
â”‚   â”œâ”€â”€ Root.jsx              # auth gate + /admin + /reset-password routes
â”‚   â”œâ”€â”€ App.jsx               # signed-in dashboard shell
â”‚   â”œâ”€â”€ pages/                # auth pages + AdminPage.jsx
â”‚   â”œâ”€â”€ components/           # dashboard, product UI, modals, settings
â”‚   â”œâ”€â”€ context/              # AuthContext + WarrantyContext
â”‚   â”œâ”€â”€ services/api.js       # fetch wrapper + admin API
â”‚   â””â”€â”€ styles.css            # design system + admin styles
â””â”€â”€ server/                   # Express API
    â”œâ”€â”€ src/index.js          # app setup, CORS, static SPA, startup
    â”œâ”€â”€ src/models/           # User, Product, AuditLog
    â”œâ”€â”€ src/routes/           # auth, products, uploads, admin
    â”œâ”€â”€ src/middleware/auth.js# JWT cookie, requireAuth, requireAdmin
    â”œâ”€â”€ src/adminBootstrap.js # ensure the admin account exists
    â”œâ”€â”€ src/reminders.js      # expiry reminder scheduler
    â””â”€â”€ uploads/              # uploaded bill images (gitignored)
```

## API Overview

Auth uses an HTTP-only `wv_token` cookie. A `Bearer <token>` header is also accepted.

### Auth
| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/api/auth/register` | Create an account |
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Sign out |
| GET | `/api/auth/me` | Current user (or `null`) |
| POST | `/api/auth/forgot-password` | Request a reset link |
| POST | `/api/auth/reset-password` | Set a new password |
| GET/PUT | `/api/auth/settings` | Reminder settings |
| POST | `/api/auth/settings/test-reminder` | Send a test reminder |
| POST | `/api/auth/reminders/run` | Run reminder check now |

### Products
| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/products` | List the signed-in user's products |
| POST | `/api/products` | Create a product |
| GET/PUT/DELETE | `/api/products/:id` | Read / update / delete one product |
| DELETE | `/api/products/samples` | Remove demo products |
| DELETE | `/api/products` | Clear the vault |

### Admin (requires `role: "admin"`)
| Method | Route | Purpose |
| --- | --- | --- |
| POST | `/api/admin/login` | Admin-only sign in |
| POST | `/api/admin/logout` | Sign out of the admin portal |
| GET | `/api/admin/session` | Current admin |
| GET | `/api/admin/stats` | Platform overview |
| GET/POST | `/api/admin/users` | List / create users |
| PATCH/DELETE | `/api/admin/users/:id` | Update role/status/details or delete |
| POST | `/api/admin/users/:id/reset-password` | Set a user's password |
| GET | `/api/admin/products` | List products across all vaults |
| DELETE | `/api/admin/products/:id` | Delete any product |
| GET | `/api/admin/activity` | Audit log |

### Other
| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Service + database health |
| POST | `/api/uploads` | Upload a bill image (multipart `bill`) |

## MongoDB Collections

- **users** - name, email, bcrypt `passwordHash`, `role`, `status`, `tokenVersion`,
  reset-token fields, notification settings, timestamps.
- **products** - `owner` reference, name, brand, category, purchase date, warranty value /
  unit, price, store, notes, bill URL, sample flag, reminder history, timestamps.
- **auditlogs** - admin reference, admin name/email, action, target type/id, detail, timestamps.

## Testing Checklist

Manual end-to-end checks used for this project:

1. Register a new account, sign out, sign in again.
2. Forgot password -> reset link -> new password -> sign in.
3. Add a product, upload a bill, view it, edit it, delete it.
4. Search / filter / sort the vault; confirm dashboard totals update.
5. Trigger a test reminder email from Settings (requires SMTP).
6. Double-click the login logo -> admin sign in.
7. Admin: create a user, promote/demote, suspend (login blocked), reactivate,
   reset password, delete the user.
8. Admin: delete a product from another vault; confirm the owner no longer sees it.
9. Confirm the activity log records each admin mutation.
10. Run `npm run build` and confirm the production server serves the SPA and `/api/health`.

Input validation exists on both client and server; API errors return JSON with field
details, and the UI renders inline error states.

## Production / Deployment

```bash
npm run install:all
npm run build
node server.js
```

Express serves the built SPA from `dist/` and the API from the same origin.

For a live deployment see `docs/DEPLOYMENT.md`:

- **Option A:** one Render web service (frontend + backend) + MongoDB Atlas.
- **Option B:** Vercel frontend + Render backend + MongoDB Atlas. Set
  `VITE_API_URL`, `CORS_ORIGIN`, `CLIENT_URL`, `COOKIE_SECURE=true` and
  `COOKIE_SAMESITE=none` for cross-site cookies.

Never commit `server/.env` or the Gmail app password. Set secrets as host environment
variables and change the default admin credentials.

## Expo Rubric Mapping (100 marks)

| # | Criteria | Where it is satisfied |
| --- | --- | --- |
| 1 | Prototype & Project Planning (15) | `docs/PROJECT_PLAN.md`: idea, problem, target users, requirements, workflow; working prototype in this repo |
| 2 | Frontend Design - React (20) | Component-based React app, routing, responsive CSS, dashboard charts, modals, forms, search/filter/sort, hidden admin console |
| 3 | Backend Implementation - Node (20) | Express app, auth/uploads/products/admin routes, middleware, validation, reminders, admin bootstrap, audit logging |
| 4 | Database Integration - MongoDB (15) | Mongoose connection, `users` / `products` / `auditlogs` collections, full CRUD, owner-scoped queries |
| 5 | Testing & Functionality (15) | Input validation, JSON error handling, end-to-end manual checklist, production build + server verified |
| 6 | Deployment (15) | Production build served by Express; `docs/DEPLOYMENT.md`, `render.yaml`, `vercel.json`, `.env.example`; MongoDB Atlas-ready |

## Documentation

- `docs/PROJECT_PLAN.md` - planning / prototype artifact
- `docs/DEPLOYMENT.md` - deployment guide
- `docs/ADMIN.md` - hidden admin portal guide

