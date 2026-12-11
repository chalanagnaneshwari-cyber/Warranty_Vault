# Hidden Admin Portal

The admin console is intentionally not linked from the public app. It is a separate
route (`/admin`) with its own sign-in and its own API guard.

## Opening it

1. Start the API (`node server.js`) and the frontend (`npm run dev`).
2. Go to the sign-in page.
3. **Double-click the WarrantyVault logo** (left panel on desktop, small logo on mobile).
4. Sign in with an admin account.

You can also open `http://localhost:5173/admin` directly.

## Admin account bootstrap

On startup the API runs `ensureAdminAccount()` (`server/src/adminBootstrap.js`):

| Situation | Result |
| --- | --- |
| `ADMIN_EMAIL` does not exist | Creates an admin using `ADMIN_PASSWORD` |
| `ADMIN_EMAIL` exists | Promotes it to `role: "admin"` and reactivates it |
| `ADMIN_EMAILS` lists existing emails | Promotes each one |
| No admin vars and no admin exists | Logs a warning; the portal has no account |

Local defaults in `server/.env`:

```env
ADMIN_EMAIL=admin@warrantyvault.app
ADMIN_PASSWORD=Admin@12345
```

Change the password from **Users -> key icon** (recommended before deployment), or set a
new `ADMIN_PASSWORD` before the account is created for the first time.

## What an admin can do

### Overview
- Total users, new users this week, products, admins, suspended accounts.
- Warranty health: valid / expiring soon / expired.
- Tracked purchase value and category distribution.
- System health: environment, uptime, SMTP status, sample seeding.
- Newest users and recent admin activity.

### Users
- Search by name or email.
- Create a user or another admin.
- Promote / demote admin access.
- Suspend / reactivate an account.
- Reset a password (invalidates existing sessions).
- Delete an account and all of its products and uploaded bills.

### Products
- Search every vault by product, brand, category or store.
- Filter by warranty status.
- See the owner, purchase date, expiry date and days remaining.
- Delete any product and its bill file.

### Activity
- A durable audit log (`auditlogs` collection) recording the admin, action, target
  type/id, human-readable detail and timestamp.

## Safety rules

- Every `/api/admin/*` route except `login` / `logout` requires both `requireAuth` and
  `requireAdmin`.
- Non-admin accounts get `403` from admin endpoints, even if they are signed in.
- Suspended accounts cannot sign in and their existing cookies stop resolving.
- An admin cannot demote, suspend or delete their own account.
- Role changes take effect immediately because routes read the live user document.
- All privileged mutations are audited.

## Files

| File | Role |
| --- | --- |
| `src/pages/AdminPage.jsx` | Admin login + console UI |
| `src/Root.jsx` | Renders `/admin` outside the user app/provider tree |
| `src/pages/AuthLayout.jsx` | Exposes the logo double-click handler |
| `src/pages/LoginPage.jsx` | Navigates to `/admin` on logo double-click |
| `src/services/api.js` | `adminApi` fetch methods |
| `server/src/routes/admin.js` | Admin API |
| `server/src/middleware/auth.js` | `requireAuth`, `requireAdmin`, cookie helpers |
| `server/src/adminBootstrap.js` | Startup admin creation/promotion |
| `server/src/models/AuditLog.js` | Audit log model |
