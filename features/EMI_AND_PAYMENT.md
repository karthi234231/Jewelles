# EMI_AND_PAYMENT — Feature Design Document
**JOJEWELLS | Version 1.0 | Author: Engineering Team | Date: 2026-04-23**

---

## Executive Summary

JOJEWELLS currently operates a WhatsApp-based checkout where the customer sends a cart summary via WhatsApp and the owner manually confirms orders. This is a zero-infrastructure approach that works at low volume but is the primary conversion bottleneck at scale: there is no payment capture, no order tracking, no fraud protection, and the checkout flow breaks entirely outside of business hours. This document specifies the complete payment infrastructure upgrade — from Razorpay integration (the primary gateway) through BNPL instruments (Simpl, LazyPay), UPI deep links, NetBanking, and Cash-on-Delivery.

The jewellery category in India has a specific payment dynamic: average order values (AOV) above ₹2,000 make BNPL highly relevant (Simpl and LazyPay cover up to ₹5,000 and ₹1,00,000 respectively), while COD remains critical for first-time buyers who do not yet trust the brand. The payment layer must be designed to handle the full Indian payment stack, be PCI DSS scope-reducing (tokenization via Razorpay Vault), and degrade gracefully back to WhatsApp if all payment APIs fail. Security is non-negotiable: jewellery businesses are high-value targets for payment fraud.

---

## User Stories

1. **As a customer with UPI**, I want to pay via UPI intent (PhonePe/GPay opens automatically) without typing my VPA, so that checkout takes under 10 seconds.
2. **As a customer buying a ₹4,500 necklace set**, I want to split it into 3 equal monthly payments via Simpl or LazyPay, so that the price feels accessible.
3. **As a customer who saved their card previously**, I want to pay with a saved card using a 4-digit PIN, so that I do not re-enter 16 digits every time.
4. **As a customer in a rural area**, I want to pay Cash on Delivery, so that I can inspect the jewellery before paying.
5. **As a customer whose UPI payment failed**, I want to be automatically redirected to try another payment method within the same checkout session, without losing my cart.
6. **As a customer**, I want to see an EMI calculator on the product page showing exact monthly instalment amounts for 3/6/9/12 month tenures, before I add to cart.
7. **As the store owner**, I want to receive a Razorpay webhook confirming payment, which then sends the customer a WhatsApp order confirmation automatically.
8. **As the store owner**, I want all payment failures logged with enough metadata (payment ID, error code, bank response) to investigate disputes.

---

## Technical Architecture

```
┌──────────────────────────────────────────────────────────────────────────┐
│                           CLIENT LAYER                                   │
│  ┌──────────────────┐  ┌────────────────────┐  ┌──────────────────────┐ │
│  │  EMICalculator   │  │  PaymentMethodPicker│  │  CheckoutButton      │ │
│  │  (Product Page)  │  │  (Cart Page)        │  │  (existing component)│ │
│  └────────┬─────────┘  └────────┬────────────┘  └──────────┬───────────┘│
│           └────────────────────┴──────────────────────────┘            │
│                                │                                        │
│                    usePayment() hook                                     │
│                   Razorpay.js (CDN, lazy-loaded)                        │
└────────────────────────────────┼────────────────────────────────────────┘
                                 │ HTTPS
┌────────────────────────────────▼────────────────────────────────────────┐
│                     API LAYER (Next.js Route Handlers)                  │
│                                                                         │
│  POST /api/payment/create-order   → Razorpay Orders API                 │
│  POST /api/payment/verify         → HMAC signature verify               │
│  POST /api/payment/webhook        → Razorpay webhook receiver           │
│  POST /api/payment/emi/options    → Fetch EMI options from Razorpay     │
│  POST /api/payment/cod/confirm    → COD order registration              │
│  GET  /api/payment/status/:id     → Order status lookup                 │
└──────────┬─────────────────────────────────────┬───────────────────────┘
           │                                     │
┌──────────▼────────────────┐    ┌───────────────▼───────────────────────┐
│      Razorpay APIs        │    │           Supabase                    │
│  Orders API               │    │  orders table                         │
│  Payments API             │    │  payment_attempts table               │
│  EMI Plans API            │    │  webhook_events table (audit log)     │
│  Razorpay Vault (tokens)  │    └───────────────────────────────────────┘
│  BNPL: Simpl / LazyPay   │
│  (via Razorpay instruments)│
└───────────────────────────┘
           │
           │ WhatsApp notification on confirmed payment
           ▼
┌──────────────────────────────────────────────────────────────────────────┐
│    WhatsApp Business API (Meta) / wa.me deep link (current fallback)    │
└──────────────────────────────────────────────────────────────────────────┘
```

---

## Database Schema

```sql
-- ── orders ─────────────────────────────────────────────────────────────────────
-- Master order record. Created when customer initiates checkout.
CREATE TABLE orders (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID REFERENCES auth.users(id),   -- NULL for guest checkout
  razorpay_order_id     TEXT UNIQUE,                      -- rz_ord_xxxxxxxx
  status                TEXT NOT NULL DEFAULT 'created'
                        CHECK (status IN (
                          'created', 'pending_payment', 'paid',
                          'cod_confirmed', 'failed', 'refunded', 'partially_refunded'
                        )),
  amount_inr            INTEGER NOT NULL,                  -- in paise (INR × 100)
  amount_paid_inr       INTEGER DEFAULT 0,
  coupon_discount_inr   INTEGER DEFAULT 0,
  points_discount_inr   INTEGER DEFAULT 0,
  shipping_inr          INTEGER DEFAULT 0,
  gift_wrap_inr         INTEGER DEFAULT 0,
  tax_inr               INTEGER DEFAULT 0,
  payment_method        TEXT,                             -- 'upi', 'card', 'bnpl', 'cod', 'netbanking'
  payment_provider      TEXT,                             -- 'razorpay', 'simpl', 'lazypay', 'cod'
  cart_snapshot         JSONB NOT NULL,                   -- full cart at time of checkout
  customer_name         TEXT,
  customer_phone        TEXT,
  shipping_address      JSONB,
  whatsapp_notified     BOOLEAN DEFAULT false,
  notes                 TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_razorpay_order_id ON orders(razorpay_order_id);
CREATE INDEX idx_orders_created_at ON orders(created_at DESC);

-- ── payment_attempts ───────────────────────────────────────────────────────────
-- Every payment attempt is logged, including failures.
CREATE TABLE payment_attempts (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id              UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  razorpay_payment_id   TEXT UNIQUE,                      -- pay_xxxxxxxx
  razorpay_order_id     TEXT,
  razorpay_signature    TEXT,                             -- stored after verification
  amount_inr            INTEGER NOT NULL,
  method                TEXT,                             -- 'upi', 'card', 'bnpl', etc.
  bank                  TEXT,
  vpa                   TEXT,                             -- UPI VPA (masked)
  card_network          TEXT,                             -- 'Visa', 'Mastercard', etc.
  card_last4            TEXT,
  emi_months            INTEGER,
  status                TEXT NOT NULL DEFAULT 'initiated'
                        CHECK (status IN (
                          'initiated', 'authorized', 'captured', 'failed', 'refunded'
                        )),
  failure_reason        TEXT,
  failure_code          TEXT,                             -- Razorpay error code
  gateway_response      JSONB,                            -- full Razorpay payment object
  ip_address            INET,
  user_agent            TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_payment_attempts_order_id ON payment_attempts(order_id);
CREATE INDEX idx_payment_attempts_razorpay_payment_id ON payment_attempts(razorpay_payment_id);

-- ── webhook_events ─────────────────────────────────────────────────────────────
-- Immutable log of every Razorpay webhook received. Never mutate rows.
CREATE TABLE webhook_events (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id              TEXT UNIQUE NOT NULL,              -- Razorpay X-Razorpay-Event-Id header
  event_type            TEXT NOT NULL,                     -- 'payment.captured', 'refund.created', etc.
  razorpay_entity_id    TEXT,
  payload               JSONB NOT NULL,
  signature_valid       BOOLEAN NOT NULL,
  processed             BOOLEAN NOT NULL DEFAULT false,
  processing_error      TEXT,
  received_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_webhook_events_event_type ON webhook_events(event_type);
CREATE INDEX idx_webhook_events_processed ON webhook_events(processed) WHERE NOT processed;

-- ── saved_payment_methods ──────────────────────────────────────────────────────
-- Razorpay Vault tokens — never store raw card numbers.
CREATE TABLE saved_payment_methods (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  razorpay_token_id     TEXT NOT NULL UNIQUE,             -- Razorpay Vault token
  method_type           TEXT NOT NULL CHECK (method_type IN ('card', 'upi')),
  display_label         TEXT NOT NULL,                    -- "Visa ending 4242" or "user@ybl"
  card_network          TEXT,
  card_last4            TEXT,
  card_expiry_month     INTEGER,
  card_expiry_year      INTEGER,
  vpa                   TEXT,                             -- masked UPI VPA
  is_default            BOOLEAN DEFAULT false,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_saved_methods_user_id ON saved_payment_methods(user_id);
```

---

## Payment Method Support Matrix

| Method | Provider | Min Amount | Max Amount | Phase |
|--------|----------|-----------|-----------|-------|
| UPI (Intent/QR) | Razorpay | ₹1 | ₹1,00,000 | 1 |
| Debit/Credit Card | Razorpay | ₹1 | ₹10,00,000 | 1 |
| NetBanking (60+ banks) | Razorpay | ₹1 | ₹10,00,000 | 1 |
| Cash on Delivery | Internal | ₹1 | ₹10,000 | 1 |
| Simpl BNPL | Razorpay instrument | ₹500 | ₹10,000 | 2 |
| LazyPay BNPL | Razorpay instrument | ₹500 | ₹1,00,000 | 2 |
| Card EMI (3/6/9/12m) | Razorpay | ₹2,000 | No limit | 2 |
| Cardless EMI (ZestMoney) | Razorpay instrument | ₹2,000 | ₹2,00,000 | 3 |
| Pay Later (ICICI/HDFC) | Razorpay | ₹500 | ₹5,00,000 | 3 |

---

## API Design

### POST /api/payment/create-order

**Purpose:** Create a Razorpay Order before the payment modal opens.

**Auth:** User JWT or guest session cookie.

**Request:**
```typescript
interface CreateOrderRequest {
  cartItems: Array<{
    productId: string;
    name: string;
    qty: number;
    priceInr: number;
    giftWrap: boolean;
  }>;
  couponCode?: string;
  couponDiscountInr?: number;
  loyaltyPointsRedeemed?: number;
  loyaltyDiscountInr?: number;
  shippingAddress?: {
    name: string;
    phone: string;
    addressLine1: string;
    city: string;
    state: string;
    pincode: string;
  };
  preferredMethod?: 'upi' | 'card' | 'bnpl' | 'netbanking' | 'cod';
}
```

**Response 200:**
```typescript
interface CreateOrderResponse {
  orderId: string;              // internal UUID
  razorpayOrderId: string;      // rz_ord_xxxxx (for Razorpay.js)
  razorpayKeyId: string;        // NEXT_PUBLIC_RAZORPAY_KEY_ID
  amountPaise: number;          // amount in paise
  currency: 'INR';
  orderAmountBreakdown: {
    subtotal: number;
    shipping: number;
    giftWrap: number;
    tax: number;
    couponDiscount: number;
    loyaltyDiscount: number;
    total: number;
  };
  emiOptions?: EMIOption[];     // populated if amount >= 2000
}

interface EMIOption {
  bank: string;
  tenure: number;             // months: 3, 6, 9, 12
  monthlyInstalment: number;  // INR
  interestRate: number;       // annual %
  totalInterest: number;      // INR
  processingFee: number;      // INR
}
```

**Implementation:**
```typescript
// app/api/payment/create-order/route.ts
import Razorpay from 'razorpay';

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export async function POST(req: Request) {
  const body: CreateOrderRequest = await req.json();

  // 1. Recalculate total server-side (never trust client total)
  const total = recalculateTotal(body);

  // 2. Create Razorpay order
  const rzOrder = await razorpay.orders.create({
    amount: total * 100,        // paise
    currency: 'INR',
    receipt: `joje_${Date.now()}`,
    notes: {
      internal_order_id: internalOrderId,
      customer_phone: body.shippingAddress?.phone ?? '',
    },
  });

  // 3. Persist to orders table with status 'pending_payment'
  // 4. Return razorpayOrderId + keyId to client

  return Response.json({ razorpayOrderId: rzOrder.id, razorpayKeyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID });
}
```

---

### POST /api/payment/verify

**Purpose:** Verify HMAC signature after successful Razorpay payment. Called client-side with payment response.

**CRITICAL: This must re-verify the signature server-side. Never trust client-reported payment status.**

**Request:**
```typescript
interface VerifyPaymentRequest {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  internalOrderId: string;
}
```

**Server-side verification:**
```typescript
import crypto from 'crypto';

function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string
): boolean {
  const body = `${orderId}|${paymentId}`;
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
    .update(body)
    .digest('hex');
  return crypto.timingSafeEqual(
    Buffer.from(expectedSignature),
    Buffer.from(signature)
  );
}
```

**Response 200:**
```typescript
interface VerifyPaymentResponse {
  success: true;
  orderId: string;
  paymentId: string;
  whatsappConfirmationUrl: string;  // pre-built wa.me URL with order details
}
```

**Response 400 (invalid signature):**
```typescript
{ success: false, error: 'SIGNATURE_MISMATCH' }
```

---

### POST /api/payment/webhook

**Purpose:** Receive and process Razorpay webhooks. This is the authoritative payment confirmation — NOT the client-side verify endpoint.

**Security:** Verify `X-Razorpay-Signature` header using webhook secret (different from API key secret).

**Supported Events:**
| Event | Action |
|-------|--------|
| `payment.captured` | Mark order as `paid`, trigger WhatsApp notification, credit loyalty points |
| `payment.failed` | Log failure, update payment_attempts row |
| `refund.created` | Mark order as `refunded`, reverse loyalty points |
| `order.paid` | Idempotent confirmation of full order payment |

**Implementation notes:**
- Respond `200 OK` immediately even if downstream processing fails (to prevent Razorpay retries)
- Use a background queue (Supabase pg_notify or simple async) for post-webhook effects
- Store every event in `webhook_events` table before processing
- Idempotency: check `event_id` before processing — Razorpay retries on non-2xx responses

---

### POST /api/payment/emi/options

**Request:** `{ amountInr: number, bankCode?: string }`

**Response:**
```typescript
interface EMIOptionsResponse {
  eligible: boolean;
  minAmount: number;   // 2000
  plans: EMIOption[];  // from Razorpay /v1/emi-plans API
}
```

---

### POST /api/payment/cod/confirm

**Purpose:** Register a COD order (no Razorpay involved).

**Request:**
```typescript
interface CODConfirmRequest {
  cartItems: CartItem[];
  customerName: string;
  customerPhone: string;
  shippingAddress: Address;
  pincode: string;   // validate COD availability for this pincode
}
```

**Validation:**
- Pincode must be COD-eligible (query pincode serviceability table)
- Order amount must be ≤ ₹10,000 (COD limit to manage risk)
- Rate limit: max 1 COD order per phone per 24h

---

## EMI Calculator Component

```typescript
// components/payment/EMICalculator.tsx

interface EMICalculatorProps {
  productPriceInr: number;
  onSelectEMI?: (plan: EMIPlan) => void;  // called from product page CTA area
}

interface EMIPlan {
  tenure: number;         // 3 | 6 | 9 | 12
  monthlyInr: number;
  totalInr: number;       // monthlyInr × tenure
  interestInr: number;
  provider: string;       // 'Bajaj', 'HDFC', 'ICICI', etc.
}

// EMI formula (reducing balance method):
// M = P × r × (1+r)^n / ((1+r)^n - 1)
// where r = annual_rate / 12 / 100, n = tenure_months

export function calculateEMI(principal: number, annualRate: number, tenure: number): number {
  if (annualRate === 0) return Math.ceil(principal / tenure);
  const r = annualRate / 12 / 100;
  const emi = (principal * r * Math.pow(1 + r, tenure)) / (Math.pow(1 + r, tenure) - 1);
  return Math.ceil(emi);
}
```

**UI behavior:**
- Shown on ProductPage for items priced ≥ ₹2,000
- Tab strip: "3 months | 6 months | 9 months | 12 months"
- Each tab shows: monthly instalment, total payable, interest amount, processing fee
- "No Cost EMI available" badge when interestRate === 0 (specific bank offers)
- On mobile: horizontal scroll tabs, large instalment amount prominent

---

## Security Considerations (PCI DSS)

### Scope Reduction Strategy

JOJEWELLS must **never** touch raw card numbers. The architecture achieves this through:

1. **Razorpay.js hosted payment modal** — card entry happens inside Razorpay's iframe (their PCI scope, not ours)
2. **Razorpay Vault** — recurring card payments use tokens, stored in `saved_payment_methods.razorpay_token_id`
3. **No card data in logs** — all logger middleware must strip `card_number`, `cvv`, `expiry` fields from request/response logs
4. **Server-side amount recalculation** — the `create-order` API recomputes total from product IDs, ignoring client-passed totals
5. **Webhook signature verification** — `X-Razorpay-Signature` verified with `crypto.timingSafeEqual` (prevents timing attacks)
6. **HMAC payment verification** — post-payment signature verified server-side before marking order as paid

### Environment Variables Required

```env
RAZORPAY_KEY_ID=rzp_live_xxxxxxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxxxxxxxxxxxxxx    # Never expose to client
RAZORPAY_WEBHOOK_SECRET=xxxxxxxxxxxxxxxxxxxx # Different from API secret
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_live_xxxx   # Only this goes to browser
```

### Additional Controls

- **CSRF protection:** POST endpoints require `Content-Type: application/json` (no form-encoded attacks)
- **Rate limiting:** `create-order` limited to 10 requests/minute per IP via Netlify Edge Functions
- **Fraud signals:** Log `ip_address` and `user_agent` on every payment attempt
- **3DS enforcement:** Razorpay configuration must set `payment.capture` to `automatic` with 3DS required for cards > ₹2,000

---

## Error Handling & Retry Logic

### Client-Side Error Handling

```typescript
// Razorpay modal error handler
const rzp = new window.Razorpay({
  key: razorpayKeyId,
  order_id: razorpayOrderId,
  handler: async (response) => {
    // Payment succeeded in Razorpay — now verify server-side
    await verifyPayment(response);
  },
  modal: {
    ondismiss: () => {
      // User closed modal — show "Complete your payment" nudge
      showPaymentIncompleteToast();
    },
  },
});

rzp.on('payment.failed', (response) => {
  const { code, description, source, step, reason } = response.error;
  logPaymentFailure({ code, description, source, step, reason });

  if (code === 'BAD_REQUEST_ERROR' && reason === 'payment_failed') {
    showErrorWithRetryOption('Your bank declined this payment. Try another method.');
  } else if (source === 'customer') {
    showErrorWithRetryOption('Payment cancelled. Your cart is saved.');
  } else {
    showErrorWithRetryOption('Payment failed. Please try again or use a different method.');
  }
});
```

### Retry Matrix

| Failure Reason | Auto Retry? | User Action |
|----------------|-------------|-------------|
| Bank declined | No | Show "Try another card/UPI" |
| Network timeout | Yes (1 retry) | Spinner, then error if retry fails |
| UPI timeout (30s) | No | "UPI timed out — try NetBanking" |
| Razorpay API down | No | Fall back to WhatsApp checkout |
| Signature mismatch | No | Flag as potential fraud; show "Contact support" |
| COD pincode ineligible | No | Show eligible payment methods |

### WhatsApp Fallback

If Razorpay modal fails to load (CDN error) or user is on an unsupported browser:

```typescript
// Always render the existing WhatsApp checkout button as fallback
// Never remove the wa.me checkout path — it is the safety net
<CheckoutButton
  onClick={handleWhatsAppCheckout}   // existing implementation
  disabled={paymentInProgress}
/>
```

---

## Component Architecture

```typescript
// ── usePayment Hook ───────────────────────────────────────────────────────────
// hooks/usePayment.ts
interface UsePaymentReturn {
  createOrder: (cart: CartState) => Promise<CreateOrderResponse>;
  openRazorpayModal: (orderData: CreateOrderResponse) => void;
  verifyPayment: (paymentResponse: RazorpayPaymentResponse) => Promise<VerifyPaymentResponse>;
  paymentStatus: 'idle' | 'creating' | 'awaiting_payment' | 'verifying' | 'success' | 'failed';
  lastError: PaymentError | null;
  selectedMethod: PaymentMethod | null;
  setSelectedMethod: (method: PaymentMethod) => void;
}

// ── PaymentMethodPicker ───────────────────────────────────────────────────────
// components/payment/PaymentMethodPicker.tsx
interface PaymentMethodPickerProps {
  orderAmountInr: number;
  onSelect: (method: PaymentMethod) => void;
  selected: PaymentMethod | null;
  availableMethods: PaymentMethod[];  // from server (based on amount, user history)
}

type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'simpl' | 'lazypay' | 'emi' | 'cod';

// ── EMICalculator ─────────────────────────────────────────────────────────────
// components/payment/EMICalculator.tsx (detailed above)

// ── PaymentStatusScreen ───────────────────────────────────────────────────────
// components/payment/PaymentStatusScreen.tsx
interface PaymentStatusScreenProps {
  status: 'processing' | 'success' | 'failed';
  orderId?: string;
  paymentId?: string;
  amountInr?: number;
  onRetry?: () => void;
  onWhatsAppFallback?: () => void;
}

// ── CODAvailabilityBadge ──────────────────────────────────────────────────────
// components/payment/CODAvailabilityBadge.tsx
// Shown in PaymentMethodPicker — checks COD eligibility via pincode
interface CODAvailabilityBadgeProps {
  pincode: string;
  orderAmountInr: number;
}

// ── SavedPaymentMethods ───────────────────────────────────────────────────────
// components/payment/SavedPaymentMethods.tsx (Phase 2)
interface SavedPaymentMethodsProps {
  userId: string;
  onSelect: (tokenId: string, method: SavedMethod) => void;
}
```

---

## Implementation Phases

### Phase 1 — Razorpay Core (3 weeks)

- [ ] Install `razorpay` npm package (server-side)
- [ ] Environment variables setup (key_id, key_secret, webhook_secret)
- [ ] `POST /api/payment/create-order` route
- [ ] `POST /api/payment/verify` route with HMAC verification
- [ ] `POST /api/payment/webhook` route with signature verification
- [ ] Supabase `orders` and `payment_attempts` tables
- [ ] Razorpay.js lazy-loaded in client (dynamic import, not in `<head>`)
- [ ] `usePayment` hook with UPI + Card + NetBanking support
- [ ] `PaymentMethodPicker` component integrated into cart page
- [ ] `PaymentStatusScreen` (success/failure)
- [ ] WhatsApp notification triggered from webhook (`payment.captured`)
- [ ] COD flow with `POST /api/payment/cod/confirm`
- [ ] Test with Razorpay test keys (card: 4111 1111 1111 1111, UPI: success@razorpay)

### Phase 2 — BNPL + EMI (2 weeks)

- [ ] `POST /api/payment/emi/options` route
- [ ] `EMICalculator` component on ProductPage
- [ ] Simpl + LazyPay as Razorpay instruments in PaymentMethodPicker
- [ ] `saved_payment_methods` table + Razorpay Vault integration
- [ ] `SavedPaymentMethods` component
- [ ] Rate limiting middleware on create-order endpoint

### Phase 3 — Advanced (2 weeks)

- [ ] ZestMoney cardless EMI via Razorpay
- [ ] Pay Later (ICICI Paylater, HDFC FlexiPay)
- [ ] Retry orchestration: auto-suggest next method on failure
- [ ] Admin payment dashboard: daily revenue, failure rate by method, COD conversion
- [ ] Refund initiation API (`POST /api/payment/refund`) + loyalty point reversal
- [ ] Razorpay Smart Collect for automated bank transfer reconciliation

---

## Definition of Done

| # | Criterion | Measurement |
|---|-----------|-------------|
| 1 | Payment signature verified server-side for every captured payment | 100% of orders in `paid` status have `razorpay_signature` stored in payment_attempts |
| 2 | Webhook idempotency — same event ID processed exactly once | Duplicate webhook event_id results in 200 without double-processing |
| 3 | EMI calculator accuracy within ₹1 of Razorpay's calculation | Automated test against 10 real Razorpay EMI plan API responses |
| 4 | WhatsApp confirmation sent within 60 seconds of payment.captured | Webhook processing time p95 < 60s |
| 5 | COD orders capped at ₹10,000 | API returns 400 for COD order > ₹10,000 |
| 6 | Card data never appears in application logs | Log scanning test (regex for card patterns) |
| 7 | Payment failure rate < 8% (industry benchmark) | Razorpay dashboard + internal payment_attempts query |
| 8 | WhatsApp fallback renders if Razorpay.js fails to load | Simulated CDN failure test |

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Razorpay API outage | Low | Critical | WhatsApp fallback always rendered; Netlify status page monitoring |
| Double-charge on retry | Medium | Critical | Idempotency key (orderId) enforced at Razorpay order creation; webhook idempotency in DB |
| Amount tampering (client sends lower amount) | High | Critical | Server-side total recalculation ignores client total |
| Webhook replay attack | Medium | High | `X-Razorpay-Signature` verification + `event_id` dedup |
| Card tokenization failure | Low | Medium | Degrade gracefully to non-saved card flow |
| COD fraud (fake orders) | High | Medium | Phone OTP verification before COD; max ₹10,000 limit; 1 COD/phone/24h limit |
| PAN card data collected for orders > ₹2L | Low | High | Razorpay handles PAN collection in their modal for high-value transactions |
| BNPL approval rate low for new users | Medium | Low | Show BNPL options only after eligibility check; smooth fallback to UPI |

---

## Estimated Effort

| Phase | Backend | Frontend | QA/Security | Total |
|-------|---------|----------|-------------|-------|
| Phase 1 Core | 8 days | 6 days | 4 days | **18 days** |
| Phase 2 BNPL + EMI | 4 days | 5 days | 2 days | **11 days** |
| Phase 3 Advanced | 5 days | 3 days | 3 days | **11 days** |
| **Total** | **17 days** | **14 days** | **9 days** | **40 days** |

Security review by an external payment consultant is recommended before Phase 1 goes live. Budget ₹15,000–₹30,000 for a 1-day PCI DSS gap assessment.
