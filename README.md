<div align="center">

# KrishiHaat API Server

**Production REST API for KrishiHaat — Farm-to-Home Harvest Pre-Order Platform**

Modular Express 5 + Mongoose 9 backend powering crop catalogs, harvest batch listings, server-validated pre-orders, Stripe Checkout payments with atomic oversell protection, JWKS JWT authentication, MongoDB aggregation analytics, and Google Gemini AI tools.

<p>
  <a href="https://krishihaat-server-murex.vercel.app"><img src="https://img.shields.io/badge/Live%20API-Vercel-1F5C3A?style=for-the-badge&logo=vercel&logoColor=white" alt="Live API" /></a>
  <a href="https://krishihaat-client-omega.vercel.app"><img src="https://img.shields.io/badge/Live%20Client-Next.js-1E2A24?style=for-the-badge&logo=next.js&logoColor=white" alt="Live Client" /></a>
</p>

<p>
  <img src="https://img.shields.io/badge/Express-5.3-000000?style=flat-square&logo=express" alt="Express" />
  <img src="https://img.shields.io/badge/Mongoose-9.13-880000?style=flat-square&logo=mongoose" alt="Mongoose" />
  <img src="https://img.shields.io/badge/JWT%20JWKS-jose-1F5C3A?style=flat-square" alt="jose" />
  <img src="https://img.shields.io/badge/Stripe-23.4-635BFF?style=flat-square&logo=stripe&logoColor=white" alt="Stripe" />
  <img src="https://img.shields.io/badge/Google%20Gemini-@google/genai-4285F4?style=flat-square&logo=google&logoColor=white" alt="Gemini" />
</p>

**[API Health](https://krishihaat-server-murex.vercel.app)** · **[Live Web App](https://krishihaat-client-omega.vercel.app)**

</div>

---

## Live Links & Demo Accounts

| Service | URL |
| --- | --- |
| **Server API** | https://krishihaat-server-murex.vercel.app |
| **Client App** | https://krishihaat-client-omega.vercel.app |

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `admin@krishihaat.com` | `Admin@123` |
| **Operator** *(verified)* | `operator@krishihaat.com` | `Operator@123` |
| **Buyer (`user`)** | `user@krishihaat.com` | `User@123` |

> Other seeded accounts use password `Demo@123`.

### Stripe Sandbox Test Card

| Field | Value |
| --- | --- |
| **Card Number** | `4242 4242 4242 4242` |
| **Expiry** | Any future date (e.g. `12/34`) |
| **CVC** | Any 3 digits (e.g. `424`) |
| **ZIP / Name** | Any value |

---

## Key Architecture & Engineering Highlights

- **Strict Modular Design** — 8 feature modules (`user`, `crop`, `batch`, `order`, `payment`, `ai`, `admin`, `operator`) following `route → controller → service → model`. Routes contain zero business logic.
- **5 Core MongoDB Collections** — `user` (shared with BetterAuth, `strict: false`), `crops` (unique `name`), `batches`, `orders` (unique `tranId`), and `payments`.
- **Zero-Trust Auth Middlewares** — `verifyToken` verifies BetterAuth Bearer JWTs via remote JWKS (`jose`) and attaches only `req.user.email`. `verifyUser`, `verifyOperator`, `verifyVerifiedOperator`, and `verifyAdmin` reload the user from MongoDB to enforce roles and verification status (`401` / `403`). Every query scopes data by `req.user.email`.
- **Atomic Oversell Prevention** — Verified Stripe payments execute one conditional `Batch.findOneAndUpdate({ _id, status: 'open', availableKg: { $gte: order.quantityKg } }, { $inc: { availableKg: -order.quantityKg } }, { new: true })`. On a null race result, the order becomes `cancelled` + `refund_pending` while keeping the `VALID` payment record for refund handling.
- **Idempotent Stripe Checkout + Raw-Body Webhook** — Totals are computed strictly server-side in BDT. Redirect callbacks (`success`, `fail`, `cancel`) and the raw-body `POST /api/payment/webhook` endpoint (verified via `stripe.webhooks.constructEvent`) share idempotent order-claiming logic and handle `checkout.session.completed`, `checkout.session.expired`, and `checkout.session.async_payment_failed`.
- **MongoDB Aggregation Analytics** — Operator and Admin overview stats and Admin revenue-by-crop-category breakdowns use `$match`, `$lookup`, `$unwind`, `$group`, and `$sum`.
- **Server-Side Search, Filter, Sort & Pagination** — Escaped case-insensitive regex search (`title` / `cropName`), `category`, `district`, `sort` (`price-asc`, `price-desc`, `harvest-asc`, `latest`), `inStock=true`, and `Promise.all` pagination (`limit=9`).
- **Grounded Gemini AI (`@google/genai`)** — API key lives strictly on the server with domain system instructions, live DB batch/crop context, multi-model Flash fallback via `GEMINI_MODEL`, and friendly `503` error handling.
- **Serverless-Ready (Vercel)** — `api/index.js` + `vercel.json` rewrite + cached MongoDB connection (`globalThis._mongooseCache`); `app.listen` runs only outside Vercel.

---

## Project Structure

```text
server/
├── api/index.js                  # Vercel serverless entrypoint
├── vercel.json                   # Catch-all rewrite to /api/index.js
└── src/
    ├── app.js                    # Express app, CORS, raw webhook route, API router
    ├── server.js                 # Local dev server entry
    ├── seed.js                   # Idempotent sample data seeder
    ├── config/db.js              # Cached Mongoose connection
    ├── middlewares/              # verifyToken, roles, errorHandler
    ├── utils/                    # ApiError, asyncHandler, tranId
    └── modules/
        ├── user/                 # Profile (/api/me) + user model ("user" collection)
        ├── crop/                 # Crop CRUD + 409 delete guard
        ├── batch/                # Public listing, operator CRUD & status cascade
        ├── order/                # Server-validated pre-orders & Stripe session init
        ├── payment/              # Stripe callbacks, raw-body webhook, payment history
        ├── operator/             # Operator batches & aggregated stats
        ├── admin/                # Users, verification, batches, transactions & analytics
        └── ai/                   # Gemini chat, tips/recipe, describe, price suggestion
```

---

## API Endpoints

### Health & Authenticated User
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Health check |
| `GET` | `/api/me` | `verifyToken` | Current authenticated user profile |

### Public Catalog
| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/crops` | Public | List crops (optional `?active=true`) |
| `GET` | `/api/batches` | Public | Open batches (`search`, `category`, `district`, `sort`, `inStock`, `page`, `limit=9`) |
| `GET` | `/api/batches/:id` | Public | Single batch details |

### Buyer (`verifyToken` + `verifyUser`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/orders` | Validate pre-order, compute total server-side, save pending order, init Stripe Checkout (`{ orderId, tranId, gatewayUrl }`) |
| `GET` | `/api/orders/my` | List buyer's own orders (optional `?status`) |
| `GET` | `/api/orders/by-tran/:tranId` | Fetch buyer's own order by `tranId` |
| `GET` | `/api/payments/my` | List buyer's own payment records |
| `POST` | `/api/ai/chat` | Gemini Harvest Assistant chat with real open-batch recommendations |
| `POST` | `/api/ai/tips` | Gemini storage tips and Bangladeshi recipe for a batch |

### Operator (`verifyToken` + `verifyOperator`)
| Method | Endpoint | Notes |
| --- | --- | --- |
| `GET` | `/api/operator/batches` | Operator's own batches |
| `GET` | `/api/operator/stats` | Aggregated KPIs (batches, kg sold, revenue) |
| `POST` | `/api/batches` | **Verified operator only**; active crops only; future harvest date |
| `PATCH` | `/api/batches/:id` | **Verified operator + owner only**; open batches only; `totalKg >= soldKg` |
| `DELETE` | `/api/batches/:id` | Owner only; blocked if confirmed/paid orders exist |
| `PATCH` | `/api/batches/:id/status` | Owner only; `open→dispatched`, `open→cancelled` (`refund_pending` cascade), `dispatched→delivered` |
| `GET` | `/api/batches/:id/orders` | Owner only; batch summary + buyer fulfillment list |
| `POST` | `/api/ai/describe` | Gemini batch description generator |
| `POST` | `/api/ai/price` | Gemini BDT price range suggestion |

### Admin (`verifyToken` + `verifyAdmin`)
| Method | Endpoint | Description |
| --- | --- | --- |
| `POST` | `/api/crops` | Create crop (unique `name`, valid category) |
| `PATCH` | `/api/crops/:id` | Update crop or toggle `isActive` |
| `DELETE` | `/api/crops/:id` | Delete unused crop (`409` if referenced by any batch) |
| `GET` | `/api/admin/users` | List users (optional `?role`) |
| `PATCH` | `/api/admin/users/:id/verify` | Toggle operator verification |
| `GET` | `/api/admin/batches` | Read-only list of all batches (optional `?status`) |
| `GET` | `/api/admin/payments` | All transactions + `totalValidRevenue` (optional `?status`) |
| `GET` | `/api/admin/stats` | Aggregated overview & revenue-by-category chart data |

### Payment Callbacks & Webhook (Public)
| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/payment/success` | Verifies Stripe session, atomically decrements stock, marks confirmed/paid (or cancelled/`refund_pending` on race sell-out), saves payment, redirects to client |
| `GET` | `/api/payment/fail` | Marks pending order `failed`, records `FAILED` payment, redirects to client |
| `GET` | `/api/payment/cancel` | Marks pending order `failed`, records `CANCELLED` payment, redirects to client |
| `POST` | `/api/payment/webhook` | Raw-body Stripe webhook with signature verification (`completed`, `expired`, `async_payment_failed`) |

---

## Business Rules Enforced

- Only verified operators (`isVerified: true`) can create or edit batches, and only from active crops (`isActive: true`).
- Orders require `status === 'open'`, `harvestDate` in the future (`> today UTC`), `availableKg > 0`, and integer `quantityKg` within `[minOrderKg, availableKg]`.
- `totalAmount = quantityKg * pricePerKg + deliveryCharge` is always calculated server-side.
- `delivered` and `cancelled` batch statuses are final; invalid transitions return `400`.
- Crops referenced by any batch return `409` on delete and must be deactivated instead.

---

## Seed Data (`npm run seed`)

Safe to re-run (clears only domain collections and seeded users/accounts — never drops `session` or `verification`):
- **9 crops** (8 active, 1 inactive)
- **7 users** (1 admin, 2 verified operators, 1 pending operator, 3 buyers)
- **14 batches** (open, sold out, dispatched, delivered, cancelled)
- **10 orders** (including paid orders and 1 `refund_pending`)
- **9 payments** (`VALID`, `FAILED`, `CANCELLED`)
- Passwords hashed using `better-auth/crypto` `hashPassword`

---

## Environment Variables

Copy `.env.example` to `.env` locally (never commit `.env`):

| Variable | Description |
| --- | --- |
| `PORT` | Local server port (default `5000`) |
| `MONGODB_URI` | MongoDB connection string (same database as BetterAuth client) |
| `DB_NAME` | Database name |
| `CLIENT_URL` | Comma-separated allowed origins for CORS & redirects (first URL is primary) |
| `AUTH_JWKS_URL` | Client JWKS endpoint (`<client-url>/api/auth/jwks`) |
| `AUTH_ISSUER` | Optional JWT issuer check |
| `SERVER_URL` | Public server URL used for Stripe callback URLs (no trailing slash) |
| `STRIPE_SECRET_KEY` | Stripe secret key (`sk_test_...`) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret (`whsec_...`) for `/api/payment/webhook` |
| `GEMINI_API_KEY` | Google Gemini API key (server only) |
| `GEMINI_MODEL` | Comma-separated Flash model fallback list |

---

## Running Locally

```bash
npm install
cp .env.example .env   # Fill in your environment variables
npm run seed           # Seed sample data (optional, safe to re-run)
npm run dev            # Start dev server with nodemon
```

## Packages Used

`express` (`^5.3.0`) · `mongoose` (`^9.13.6`) · `cors` (`^2.8.6`) · `dotenv` (`^18.0.10`) · `jose` (`^6.3.1`) · `stripe` (`^23.4.0`) · `@google/genai` (`^3.12.0`) · `better-auth` (`^1.7.30`, seed hashing) · `nodemon` (`^3.1.14`, dev)
