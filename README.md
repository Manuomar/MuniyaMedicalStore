# Muniya Medical Store — Modern Compliant Pharmacy Website

Next.js 16 + React 19 + Tailwind CSS v4 pharmacy website with dual database support (**MongoDB** / **PostgreSQL**), full **Admin Console**, integrated security, and **Indian government compliance** (including **UP FSDA Circular `FSDA/OC/2026-27/3208`**).

## Quick Setup
1. **Requirements:** Node.js `20.9+` and MongoDB (local or Atlas — **India `ap-south-1` region recommended** for DPDP / e-pharmacy data localization).
2. **Install:** `npm install`
3. **Configure `.env.local`:** Copy `.env.example` to `.env.local` and fill:
   - `JWT_SECRET` (min 32 chars):
     ```bash
     node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
     ```
   - `ADMIN_PASSWORD_HASH_B64`:
     ```bash
     node -e "console.log(Buffer.from(require('bcryptjs').hashSync('APNA-STRONG-PASSWORD',12)).toString('base64'))"
     ```
   - `ADMIN_EMAIL` (your admin login email)
   - `GMAIL_USER` & `GMAIL_APP_PASSWORD` (for customer Email OTP login — supports any valid customer email!)
   - `CLOUDINARY_URL` (private authenticated storage for prescription uploads & product/pharmacist photos)
4. **Run locally:** `npm run dev`
5. **Admin Panel:** Visit `/admin/login`, then:
   - Go to **Settings** to fill your real **Drug License Form 20/21 (+ validity dates)**, **Licence Holder Name & Address**, **Registered Pharmacist roster & photos**, **GSTIN**, **FSSAI** (if selling supplements), **Grievance Officer**, and delivery charges.
   - Go to **Overview** → click **Load Demo Products** (optional) to test the storefront immediately.
   - Go to **QR Standee** → print the A4/A5 Billing Counter Poster pointing directly to `/compliance` (no login required!).
   - Refresh stock or click **Mark Stock Verified Today** at least once every **7 days** (UP FSDA Circular `FSDA/OC/2026-27/3208`).

## Key Compliance Features Built-In
- **UP FSDA Circular `FSDA/OC/2026-27/3208`:** Login-free `/compliance` portal with Drug Licences + validity dates, Licence Holder, multi-pharmacist photo & duty roster, weekly-updated stock list with timestamp, optional **Hospital Pharmacy Mode (PTR/PTC)**, and local SVG **QR Standee** generator.
- **CDSCO PvPI Mandate:** Prominent display of Adverse Drug Reaction (ADR) Toll-Free Helpline **`1800-180-3024`**.
- **Drugs & Cosmetics Rules 1945 (Rule 65):**
  - Schedule `H` / `H1` require valid RMP prescription upload + pharmacist verification before dispatch.
  - **Schedule H1 Register** auto-populated on verification with 3-year retention (no delete), date filter, Print & CSV export.
  - **Schedule X** items are blocked from online ordering (client & server).
  - Upgraded **GST Tax Invoice / Rule 65 Cash Memo** (`/receipt/[id]`) with HSN, Batch, Expiry, MRP, CGST/SGST, Prescriber & Pharmacist sign-off.
  - **Rule 65(22)** compliant: no ads/promotions for Schedule H/H1/X medicines.
- **DPCO MRP Rule:** Server rejects any product with `selling price > MRP`.
- **Consumer Protection (E-Commerce) Rules, 2020:** Country of Origin, single-figure pricing breakdown, Return/Refund policy (`/policies/returns`), live **Grievance Redressal** form (`/policies/grievance`) with 48h ack / 30d resolution tracking in Admin.
- **DPDP Act, 2023:** Explicit consent checkbox + version/timestamp on orders & grievances, Privacy Notice (`/policies/privacy`), customer JSON data export (`/api/account/export`).

## Production Security Checklist
- Always deploy behind **HTTPS** with a real domain.
- Keep **MongoDB/PostgreSQL & Cloudinary** in **India region (`ap-south-1`)** where available.
- Rate limiting in `lib/auth.js` is in-memory; for multi-instance/serverless (Vercel), swap to **Upstash Redis**.
- Run `npm audit` before going live and verify licensing wording with your local Drug Inspector.

## Folder Structure (Modular & Easy to Edit)
```text
lib/
├── auth.js              # JWT, CSRF, rate limit, timing-safe auth
├── constants.js         # Categories, Schedules (OTC/H/H1/X), defaults
├── db.js                # Switches between mongo & postgres stores
├── files.js             # Private Cloudinary upload/download
├── validate.js          # Strict validators, DPCO MRP check, CSV safety
└── store/
    ├── mongo/
    │   ├── connection.js
    │   ├── index.js
    │   ├── products.js / orders.js / settings.js / support.js / otp.js
    │   └── models/      # One file per collection (Product, Order, H1Entry, Settings, Grievance, RxInquiry, AuditLog, Counter, Otp)
    └── postgres/
        ├── connection.js
        ├── index.js
        └── products.js / orders.js / settings.js / support.js / otp.js

app/
├── components/
│   ├── SiteHeader.js / SiteFooter.js / ScheduleBadge.js / CategoryIcon.js
│   ├── shop/            # HeroSection, ProductCard, ProductDetailModal, CartDrawer, RxUploadModal
│   └── admin/           # AdminSidebar, OverviewTab, ProductsTab, OrdersTab, InquiriesTab, H1Tab, GrievancesTab, SettingsTab, QrStandeeTab, AuditLogTab
├── compliance/          # Login-free UP FSDA 2026 disclosure page & StockTable
├── policies/            # privacy, terms, returns, grievance
├── about/               # Store info & licenses
├── account/             # Customer OTP login & order history
├── receipt/[id]/        # Printable GST Tax Invoice / Rule 65 Cash Memo
├── admin/               # Admin login & slim dashboard shell
└── api/                 # auth, orders, rx-inquiry, grievance, account/export, qr, admin/[res]
```
