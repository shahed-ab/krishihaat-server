# KrishiHaat Server

Backend REST API for **KrishiHaat**, a farm-to-home harvest pre-order platform connecting Bangladeshi buyers with verified farmer group operators.

## Live URL
- Server API: `https://<your-server-domain>.vercel.app` *(replace after Vercel deploy)*
- Client App: `https://<your-client-domain>.vercel.app` *(replace after Vercel deploy)*

## Purpose
Handles crop catalog management, harvest batch listings, server-validated pre-orders, Stripe Checkout payments with atomic stock updates, role-based access control (verified via BetterAuth JWKS JWTs), MongoDB analytics aggregations, and Gemini-powered farm-produce AI tools.

## Environment Variables
Configure these in `server/.env` locally (see `.env.example`) and in Vercel Project Settings for production:

| Variable | Description |
| --- | --- |
| `PORT` | Local server port (default `5000`) |
| `MONGODB_URI` | MongoDB connection string (same database as BetterAuth client) |
| `DB_NAME` | Database name |
| `CLIENT_URL` | Comma-separated allowed client origins for CORS and payment redirects (first URL is the main client URL) |
| `AUTH_JWKS_URL` | Client BetterAuth JWKS endpoint (`<client-url>/api/auth/jwks`) |
| `AUTH_ISSUER` | Optional JWT issuer check |
| `SERVER_URL` | Public server URL used to build Stripe callback URLs |
| `STRIPE_SECRET_KEY` | Stripe secret key (`sk_test_...` for sandbox) |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret (`whsec_...`) for `POST /api/payment/webhook` |
| `GEMINI_API_KEY` | Google Gemini API key |
| `GEMINI_MODEL` | Comma-separated Gemini Flash fallback model list (e.g. `gemini-3.5-flash-lite,gemini-3.5-flash,gemini-3.8-flash,gemini-3.1-flash-lite`) |

## API Endpoints

### Health & Auth
- `GET /` — Health check
- `GET /api/me` — Authenticated user profile (`verifyToken`)

### Public
- `GET /api/crops` — List crops (optional `?active=true`)
- `GET /api/batches` — List open batches (`search`, `category`, `district`, `sort`, `inStock=true`, `page`, `limit=9`)
- `GET /api/batches/:id` — Get batch details

### Buyer (`verifyToken` + `verifyUser`)
- `POST /api/orders` — Validate pre-order, compute total server-side, create pending order, and initialize Stripe Checkout session (`{ orderId, tranId, gatewayUrl }`)
- `GET /api/orders/my` — List buyer's own orders (optional `?status`)
- `GET /api/orders/by-tran/:tranId` — Fetch buyer's own order by transaction ID
- `GET /api/payments/my` — List buyer's own payment records
- `POST /api/ai/chat` — Gemini Harvest Assistant chat with real open-batch recommendations
- `POST /api/ai/tips` — Gemini storage tips and simple Bangladeshi recipe for a batch

### Operator (`verifyToken` + `verifyOperator`)
- `GET /api/operator/batches` — List operator's own batches
- `GET /api/operator/stats` — Operator overview metrics (MongoDB aggregation)
- `POST /api/batches` — Create batch (verified operators only, active crops only)
- `PATCH /api/batches/:id` — Edit open batch (verified operators only, owner only)
- `DELETE /api/batches/:id` — Delete batch with no paid/confirmed orders (owner only)
- `PATCH /api/batches/:id/status` — Update batch status (`open→dispatched`, `open→cancelled`, `dispatched→delivered`) with order cascade
- `GET /api/batches/:id/orders` — List orders and summary for an owned batch
- `POST /api/ai/describe` — Generate concise batch description with Gemini
- `POST /api/ai/price` — Suggest fair BDT price range from crop, season, and open batches

### Admin (`verifyToken` + `verifyAdmin`)
- `POST /api/crops` — Create crop (unique name, valid category)
- `PATCH /api/crops/:id` — Update crop or toggle `isActive`
- `DELETE /api/crops/:id` — Delete unused crop (`409` if used by a batch)
- `GET /api/admin/users` — List users (optional `?role`)
- `PATCH /api/admin/users/:id/verify` — Toggle operator verification
- `GET /api/admin/batches` — List all batches (optional `?status`)
- `GET /api/admin/payments` — List transactions with `totalValidRevenue` (optional `?status`)
- `GET /api/admin/stats` — Admin overview & revenue-by-category aggregation

### Payment Callbacks (Public)
- `GET /api/payment/success` — Verifies Stripe Checkout session, atomically decrements batch stock (`findOneAndUpdate`), marks order confirmed/paid (or cancelled/`refund_pending` on race sell-out), saves payment record, redirects to client
- `GET /api/payment/fail` — Marks pending order failed, records `FAILED` payment, redirects to client
- `GET /api/payment/cancel` — Marks pending order failed, records `CANCELLED` payment, redirects to client
- `POST /api/payment/webhook` — Raw-body Stripe webhook (`checkout.session.completed`, `checkout.session.expired`, `checkout.session.async_payment_failed`) with signature verification

## Stripe Test Card (Sandbox)
| Field | Value |
| --- | --- |
| Card number | `4242 4242 4242 4242` |
| Expiry | Any future date (e.g. `12/34`) |
| CVC | Any 3 digits (e.g. `424`) |
| ZIP / Name | Any value |

## AI Feature
Uses `@google/genai` with a strict KrishiHaat system instruction (BDT pricing, crops, seasons, storage tips, recipes, polite off-topic refusal, and grounded batch recommendations). Supports automatic fallback across multiple Flash models listed in `GEMINI_MODEL`.

## Scripts
```bash
npm run dev    # Start local dev server with nodemon
npm start      # Start production server
npm run seed   # Seed sample users, crops, batches, orders, and payments
```

## Packages Used
- `express` (`^5.3.0`)
- `mongoose` (`^9.13.6`)
- `cors` (`^2.8.6`)
- `dotenv` (`^18.0.10`)
- `jose` (`^6.3.1`)
- `stripe` (`^23.4.0`)
- `@google/genai` (`^3.12.0`)
- `better-auth` (`^1.7.30`) *(password hashing in seed script)*
- `nodemon` (`^3.1.14`, dev)

## Demo Accounts
| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@krishihaat.com` | `Admin@123` |
| Operator (verified) | `operator@krishihaat.com` | `Operator@123` |
| Buyer | `user@krishihaat.com` | `User@123` |

Other seeded accounts use password `Demo@123`.
