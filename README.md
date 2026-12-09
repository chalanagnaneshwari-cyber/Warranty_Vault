# WarrantyVault — Bill & Warranty Tracker (MERN)

A full-stack personal-finance utility that keeps purchase bills and warranty countdowns together in one place, with visual expiry alerts so you act before coverage ends.

## Features

- **Accounts & auth** — register, sign in, sign out, forgot password and reset password flows. Sessions use HTTP-only JWT cookies.
- **Private vaults** — each user sees only their own products. Product and bill endpoints require authentication.
- **Product vault** — add products with purchase date, warranty period (days / months / years), category, store, amount, notes and a bill photo.
- **Bill photos** — images are resized in the browser, uploaded to the Express API and stored on the server; download or open them anytime.
- **Colour-coded expiry status** — valid (green), expiring soon within 60 days (amber), expired (red), with a per-product warranty progress bar.
- **Dashboard** — summary cards, a 6-month expiry timeline, warranty-health donut, "needs attention" list and category breakdown, all powered by Recharts.
- **Search and filter** — search by name, brand, category or store; filter by category/status and sort by expiry, recency, name or purchase date.
- **Persistent database** — products and users live in MongoDB.
- **Sample data** — new accounts get a few demo products (configurable); the first account can claim legacy pre-auth products. Samples can be removed with one click.

## Stack

| Layer     | Technology                                                    |
| --------- | ------------------------------------------------------------- |
| Database  | MongoDB + Mongoose                                            |
| Backend   | Node.js + Express, JWT auth, Multer for image uploads         |
| Frontend  | React 18 + Vite, React Router 7, Recharts, lucide-react       |

```
Warranty_card/
├── src/                  # React client
│   ├── components/       # UI components
│   ├── context/          # AuthContext + WarrantyContext (API-backed)
│   ├── pages/            # Login, Register, Forgot/Reset password
│   ├── services/api.js   # Fetch wrapper for the REST API
│   └── utils/            # date + image helpers
├── server/               # Express API
│   ├── src/
│   │   ├── models/       # Mongoose User + Product models
│   │   ├── middleware/   # JWT auth guard
│   │   ├── routes/       # /api/auth, /api/products, /api/uploads
│   │   ├── index.js      # App entry + static hosting
│   │   ├── seed.js       # Sample data CLI
│   │   └── seedData.js   # Demo products
│   ├── uploads/          # Uploaded bill images (gitignored)
│   └── .env.example
├── vite.config.js        # Dev proxy for /api and /uploads
└── package.json          # Client + dev orchestration scripts
```

## Prerequisites

- Node.js 18+ (tested on Node 24)
- MongoDB running locally on `mongodb://127.0.0.1:27017` (or a MongoDB Atlas URI)

## Getting started

1. Install all dependencies (client and server):

   ```bash
   npm run install:all
   ```

2. Configure the API. Copy the example env file and adjust if needed:

   ```bash
   cp server/.env.example server/.env
   ```

   Defaults already work with a local MongoDB install:

   ```env
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/warrantyvault
   SEED_SAMPLES=true
   CORS_ORIGIN=http://localhost:5173

   JWT_SECRET=replace-with-a-long-random-secret
   JWT_EXPIRES_IN=7d
   CLIENT_URL=http://localhost:5173
   COOKIE_SECURE=false
   SHOW_RESET_LINK=true
   ```

   Generate a real `JWT_SECRET` with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   `SHOW_RESET_LINK=true` is a development convenience: when SMTP is not configured, the forgot-password screen shows the reset link directly. Configure the optional `SMTP_*` variables and set `SHOW_RESET_LINK=false` for production email delivery.

3. Run the app (separate terminals):

   ```bash
   # Terminal 1 (backend)
   node server.js

   # Terminal 2 (frontend)
   npm run dev
   ```

   - React app: http://localhost:5173
   - API: http://localhost:5000
   - Health check: http://localhost:5000/api/health

Vite proxies `/api` and `/uploads` to the Express server, so no CORS setup is needed during development.

## Production build

```bash
npm run build     # builds the React app into dist/
npm start         # Express serves dist/ and the API on PORT
```

Open http://localhost:5000. Express serves uploaded bills from `/uploads` and the SPA for every other route.

## API

All `/api/products` and `/api/uploads` routes require a signed-in session. Authentication uses an HTTP-only `wv_token` cookie (a `Bearer <token>` header is also accepted).

### Auth

| Method | Route                        | Purpose                                       |
| ------ | ---------------------------- | --------------------------------------------- |
| POST   | `/api/auth/register`         | Create an account and sign in                 |
| POST   | `/api/auth/login`            | Sign in                                       |
| POST   | `/api/auth/logout`           | Clear the session cookie                      |
| GET    | `/api/auth/me`               | Return the signed-in user                     |
| POST   | `/api/auth/forgot-password`  | Email a 1-hour password reset link            |
| POST   | `/api/auth/reset-password`   | Set a new password using the reset token      |

### Products & uploads

| Method | Route                    | Purpose                          |
| ------ | ------------------------ | -------------------------------- |
| GET    | `/api/health`            | Server + database status         |
| GET    | `/api/products`          | List the signed-in user's products (newest first) |
| GET    | `/api/products/:id`      | Get one product                  |
| POST   | `/api/products`          | Create a product                 |
| PUT    | `/api/products/:id`      | Update a product                 |
| DELETE | `/api/products/:id`      | Delete a product and its bill    |
| DELETE | `/api/products/samples`  | Delete only the demo products    |
| DELETE | `/api/products`          | Clear the whole vault            |
| POST   | `/api/uploads`           | Upload a bill image (`bill` field, multipart) |

## Scripts

| Command                | Description                                      |
| ---------------------- | ------------------------------------------------ |
| `npm run dev`          | Run API and Vite dev server together             |
| `npm run dev:client`   | Run only the React dev server                    |
| `npm run dev:server`   | Run only the API with `node --watch`             |
| `npm run build`        | Build the production client                      |
| `npm start`            | Start the API (also serves `dist/` if built)     |
| `npm run seed`         | Insert samples if the database is empty          |
| `npm run seed:reset`   | Delete everything and re-insert sample products  |
| `npm run install:all`  | Install client and server dependencies           |

## Data model

### User

```js
{
  id: String,
  name: String,
  email: String,         // unique, lowercased
  createdAt: Date,
  updatedAt: Date
}
```

Passwords are hashed with bcrypt and never returned by the API. Password resets store a SHA-256 token hash with a 1-hour expiry.

### Product

```js
{
  id: String,            // Mongo _id exposed as id
  name: String,
  brand: String,
  category: String,      // Electronics | Mobile & Gadgets | Home Appliances | ...
  purchaseDate: String,  // YYYY-MM-DD
  warrantyValue: Number,
  warrantyUnit: String,  // days | months | years
  price: Number | null,
  store: String,
  notes: String,
  bill: String | null,   // /uploads/<file>.jpg
  isSample: Boolean,
  createdAt: Number,     // ms timestamp
  updatedAt: Number
}
```

`owner` is stored on each product but is never exposed through the API.

Warranty expiry, remaining days, progress and status are derived on the client in `src/utils/dates.js`, so they stay accurate without any scheduled jobs.

## Notes

- Uploaded bill images are capped at 6 MB by the API and are resized/compressed to JPEG (max 1400 px) in the browser before upload.
- Uploaded bill images are only served to signed-in users.
- Deleting a product, replacing its bill, removing samples or clearing the vault also deletes the associated image files from `server/uploads`.
- `server/.env` and `server/uploads/*` are gitignored.

## Deployment (rubric-ready)

See:
- `docs/PROJECT_PLAN.md` - problem statement, target users, requirements, workflow/prototype (Rubric 1)
- `docs/DEPLOYMENT.md` - deployment steps

### Quick production check (local, no errors)
```bash
npm run install:all
npm run build
node server.js
```
Open `http://localhost:5000` and verify `http://localhost:5000/api/health`.

### Recommended live deploy
**Option A - single Render web service (frontend + backend together):**
- Build: `npm run install:all && npm run build`
- Start: `node server.js`
- Add env vars from `server/.env.example` (MongoDB Atlas URI, strong JWT_SECRET, Gmail app password)
- Verify `/api/health` shows database connected

**Option B - split deploy:**
- Backend: Render (`server/`) using `render.yaml`
- Frontend: Vercel (root) with `VITE_API_URL=https://<your-render-api>.onrender.com`
- Set backend `CORS_ORIGIN`/`CLIENT_URL` to Vercel URL and `COOKIE_SECURE=true`, `COOKIE_SAMESITE=none`

### Rubric mapping
- **1. Prototype & Planning (15):** `docs/PROJECT_PLAN.md` + README features/workflow
- **2. Frontend React (20):** React components/pages, routing, responsive UI, dashboard/charts, forms/modals
- **3. Backend Node (20):** Express APIs, auth/business logic, middleware, frontend-backend integration
- **4. MongoDB (15):** Mongoose models, Atlas/local connection, CRUD for users/products
- **5. Testing & Functionality (15):** validation, error handling, manual end-to-end flow; build passes
- **6. Deployment (15):** production build + server verified; Render/Vercel/Atlas configs included (`render.yaml`, `vercel.json`, `.env.example`)


