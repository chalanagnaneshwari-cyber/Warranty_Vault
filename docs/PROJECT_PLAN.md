# WarrantyVault — Project Planning (Expo)

## 1. Project Idea
**WarrantyVault** is a full-stack web app that stores product purchase bills and tracks warranty expiry dates in one place. It helps users avoid losing warranty benefits by showing clear status alerts and sending email reminders before expiry.

## 2. Problem Identification
- Purchase bills/receipts are often lost (paper, WhatsApp, email, gallery).
- Warranty periods are forgotten until a product fails.
- Users miss claims because they don’t know expiry dates or can’t find proof of purchase.

## 3. Target Users
- Households managing appliances/electronics warranties
- Students/young professionals with gadgets
- Small office/home office users tracking device warranties

## 4. Requirements

### Functional
- User registration, login, logout, forgot/reset password
- Add/edit/delete products with purchase date, warranty period, category, store, amount, notes
- Upload and view bill image/receipt
- Dashboard with warranty status summary and charts
- Search/filter/sort products
- Expiry status: valid / expiring soon / expired
- Email reminder before warranty expiry (includes 1 week + 2 days / 9 days)
- Hidden admin portal: double-click the login logo, manage users (roles, suspension,
  password resets, deletion), all products, and an audit log of admin actions

### Non-functional
- Secure auth (hashed passwords, HTTP-only JWT cookie)
- Per-user private data access
- Input validation and error handling
- Responsive UI (desktop/mobile)
- MongoDB persistence

## 5. Workflow / Prototype
1. **Register/Login** → user enters vault
2. **Add Product** → fill product details + upload bill
3. **Save to MongoDB** (owner-scoped)
4. **Dashboard/List View** → see all products, status, search/filter
5. **Expiry Tracking** → system calculates expiry and marks soon/expired
6. **Reminder** → backend checks due warranties and sends Gmail reminder (SMTP/App Password)
7. **Claim support** → user opens product and views/downloads bill before expiry
8. **Administration** → double-click the login logo → admin signs in → manages users,
   products and the audit trail (role-based, guarded API)

## 6. Tech Stack
- **Frontend:** React.js (Vite), React Router, Recharts
- **Backend:** Node.js, Express.js
- **Database:** MongoDB (Mongoose)
- **Auth:** JWT cookie + bcrypt
- **Upload/Email:** Multer, Nodemailer
