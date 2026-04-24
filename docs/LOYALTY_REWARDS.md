# LOYALTY_REWARDS — Feature Design Document
**JOJEWELLS | Version 1.0 | Author: Engineering Team | Date: 2026-04-23**

---

## Executive Summary

The JOJEWELLS Loyalty Rewards system is a tiered points programme designed to increase customer lifetime value (LTV) and repeat purchase rate — the two metrics that most directly determine whether a jewellery brand survives past its first cohort of buyers. Jewellery is a high-consideration, low-frequency purchase category: the average customer buys once and disappears unless there is a structural incentive to return. A well-designed loyalty programme solves the re-engagement problem by making every interaction — a purchase, a review, a referral — convert into a tangible future benefit that pulls the customer back.

For JOJEWELLS specifically, the programme is designed around the Indian cultural context of gifting and festival cycles (Diwali, Akshaya Tritiya, Dhanteras, weddings). Points earned in April should feel urgently redeemable before Diwali in October. The tier system (Silver → Gold → Platinum) mirrors the jewellery metals themselves — a deliberate naming choice that reinforces brand identity. Platinum members will receive early access to new collections and home trial priority slots, creating an aspirational tier that drives organic advocacy. The entire system is built on Supabase with Row Level Security, ensuring user data isolation without application-level middleware.

---

## User Stories

1. **As a first-time buyer**, I want to see how many points my current cart will earn me before I complete checkout, so that I feel the immediate value of joining the programme.
2. **As a returning customer**, I want to redeem my accumulated points at checkout to get a rupee discount, so that I feel rewarded for my loyalty without needing a coupon code.
3. **As a Silver member**, I want to see exactly how many more points I need to reach Gold tier, with a visual progress bar, so that I am motivated to make one more purchase.
4. **As a customer who just left a review**, I want to receive a push/WhatsApp notification confirming I earned 50 points for my review within 5 minutes.
5. **As a customer who referred a friend**, I want to see my referral bonus points credited only after my friend completes their first purchase — not just when they sign up.
6. **As a Platinum member**, I want my points to never expire as long as I make at least one purchase per year, so that I am not punished for seasonal purchasing patterns.
7. **As a customer requesting a refund**, I want the points I earned on that purchase to be automatically reversed without needing to contact support.
8. **As an admin**, I want to view a dashboard of total points liability (outstanding unredeemed points × redemption value) so that I can manage financial exposure.

---

## Technical Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                         CLIENT LAYER                                │
│  ┌──────────────┐  ┌─────────────────┐  ┌────────────────────────┐ │
│  │PointsDisplay │  │ TierProgressBar │  │ RedemptionWidget       │ │
│  │ (Cart/Header)│  │ (Account Page)  │  │ (Checkout OrderSummary)│ │
│  └──────┬───────┘  └────────┬────────┘  └───────────┬────────────┘ │
│         └──────────────────┴──────────────────────────┘            │
│                              │                                      │
│                     usePoints() hook                                │
└──────────────────────────────┼──────────────────────────────────────┘
                               │ REST / Supabase Realtime
┌──────────────────────────────▼──────────────────────────────────────┐
│                      API LAYER (Next.js Route Handlers)             │
│  POST /api/loyalty/earn        GET /api/loyalty/balance             │
│  POST /api/loyalty/redeem      POST /api/loyalty/referral/generate  │
│  POST /api/loyalty/referral/apply                                   │
│  POST /api/loyalty/admin/adjust  (admin-only, service-role JWT)     │
└──────────────────────────────┬──────────────────────────────────────┘
                               │
┌──────────────────────────────▼──────────────────────────────────────┐
│                        SUPABASE                                     │
│  ┌──────────────┐  ┌──────────────────┐  ┌──────────────────────┐  │
│  │ loyalty_      │  │ loyalty_         │  │ loyalty_referral_    │  │
│  │ accounts      │  │ transactions     │  │ codes                │  │
│  └──────────────┘  └──────────────────┘  └──────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │              Supabase Functions (pg/plpgsql)                 │   │
│  │  fn_earn_points()   fn_redeem_points()   fn_expire_points()  │   │
│  └──────────────────────────────────────────────────────────────┘   │
│  ┌──────────────────────────────────────────────────────────────┐   │
│  │              Supabase Cron (pg_cron extension)               │   │
│  │  Daily: expire_stale_points()                                │   │
│  └──────────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Database Schema

### Points Earn Rules (application config — not a DB table)

| Action             | Points Earned              | Notes                                  |
|--------------------|----------------------------|----------------------------------------|
| Purchase           | 1 point per ₹10 spent      | Applied on order confirmation          |
| Write a Review     | 50 points                  | Applied after moderation approval      |
| Refer a Friend     | 200 points                 | Applied after referee's first purchase |
| Referee (first buy)| 100 points                 | Applied to new user on first purchase  |
| Birthday bonus     | 100 points                 | Applied on birthday month              |

### Tier Thresholds

| Tier     | Min Lifetime Points | Expiry Policy           | Perks                                  |
|----------|---------------------|-------------------------|----------------------------------------|
| Silver   | 0–999               | 1 year from earn date   | Standard redemption                    |
| Gold     | 1000–4999           | 2 years from earn date  | 1.25x earn multiplier, early access    |
| Platinum | 5000+               | No expiry (if 1 buy/yr) | 1.5x multiplier, home trial priority   |

---

### SQL — Table Definitions

```sql
-- ── Extension ──────────────────────────────────────────────────────────────────
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ── loyalty_accounts ───────────────────────────────────────────────────────────
-- One row per authenticated user. Points balance is authoritative here.
CREATE TABLE loyalty_accounts (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  current_points      INTEGER NOT NULL DEFAULT 0 CHECK (current_points >= 0),
  lifetime_points     INTEGER NOT NULL DEFAULT 0 CHECK (lifetime_points >= 0),
  tier                TEXT NOT NULL DEFAULT 'silver'
                      CHECK (tier IN ('silver', 'gold', 'platinum')),
  tier_updated_at     TIMESTAMPTZ,
  last_purchase_at    TIMESTAMPTZ,
  birthday            DATE,                       -- for birthday bonus
  is_fraud_flagged    BOOLEAN NOT NULL DEFAULT false,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_loyalty_accounts_user_id ON loyalty_accounts(user_id);
CREATE INDEX idx_loyalty_accounts_tier ON loyalty_accounts(tier);

-- ── loyalty_transactions ───────────────────────────────────────────────────────
-- Immutable ledger. Never UPDATE or DELETE rows — only INSERT.
-- current_balance after transaction is denormalised for audit trail.
CREATE TABLE loyalty_transactions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id          UUID NOT NULL REFERENCES loyalty_accounts(id) ON DELETE RESTRICT,
  type                TEXT NOT NULL
                      CHECK (type IN (
                        'earn_purchase', 'earn_review', 'earn_referral',
                        'earn_referral_received', 'earn_birthday',
                        'redeem', 'expire', 'admin_adjust', 'refund_reversal'
                      )),
  points              INTEGER NOT NULL,            -- positive = credit, negative = debit
  balance_after       INTEGER NOT NULL,
  reference_id        TEXT,                        -- order_id, review_id, referral_code, etc.
  reference_type      TEXT,                        -- 'order', 'review', 'referral', 'admin'
  expires_at          TIMESTAMPTZ,                 -- NULL = no expiry (Platinum)
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  idempotency_key     TEXT UNIQUE                  -- prevents double-crediting same event
);

CREATE INDEX idx_loyalty_tx_account_id ON loyalty_transactions(account_id);
CREATE INDEX idx_loyalty_tx_type ON loyalty_transactions(type);
CREATE INDEX idx_loyalty_tx_reference ON loyalty_transactions(reference_id, reference_type);
CREATE INDEX idx_loyalty_tx_expires_at ON loyalty_transactions(expires_at)
  WHERE expires_at IS NOT NULL;

-- ── loyalty_referral_codes ──────────────────────────────────────────────────────
CREATE TABLE loyalty_referral_codes (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_account_id UUID NOT NULL REFERENCES loyalty_accounts(id) ON DELETE CASCADE,
  code                TEXT NOT NULL UNIQUE,         -- e.g. 'JOJE-PRIYA-3X7K'
  referee_user_id     UUID REFERENCES auth.users(id),  -- set when claimed
  claimed_at          TIMESTAMPTZ,
  referrer_credited   BOOLEAN NOT NULL DEFAULT false,
  referee_credited    BOOLEAN NOT NULL DEFAULT false,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_referral_codes_code ON loyalty_referral_codes(code);
CREATE INDEX idx_referral_codes_referrer ON loyalty_referral_codes(referrer_account_id);

-- ── loyalty_redemptions ────────────────────────────────────────────────────────
-- Tracks redemption requests tied to checkout sessions (prevents double-spend)
CREATE TABLE loyalty_redemptions (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id          UUID NOT NULL REFERENCES loyalty_accounts(id),
  points_redeemed     INTEGER NOT NULL CHECK (points_redeemed > 0),
  rupee_value         NUMERIC(10,2) NOT NULL,       -- points_redeemed * 0.1 (₹1 per 10 pts)
  order_reference     TEXT,                          -- WhatsApp order ID or session token
  status              TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'applied', 'cancelled', 'refunded')),
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at          TIMESTAMPTZ NOT NULL           -- pending redemptions expire in 30 min
                      DEFAULT NOW() + INTERVAL '30 minutes'
);

CREATE INDEX idx_redemptions_account_id ON loyalty_redemptions(account_id);
CREATE INDEX idx_redemptions_status ON loyalty_redemptions(status);
```

### Row Level Security Policies

```sql
ALTER TABLE loyalty_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE loyalty_redemptions ENABLE ROW LEVEL SECURITY;

-- Users can only read their own account
CREATE POLICY "users_read_own_account"
  ON loyalty_accounts FOR SELECT
  USING (auth.uid() = user_id);

-- Users can only read their own transactions
CREATE POLICY "users_read_own_transactions"
  ON loyalty_transactions FOR SELECT
  USING (
    account_id IN (
      SELECT id FROM loyalty_accounts WHERE user_id = auth.uid()
    )
  );

-- Users can read referral codes they own or that have their user_id as referee
CREATE POLICY "users_read_own_referral_codes"
  ON loyalty_referral_codes FOR SELECT
  USING (
    referrer_account_id IN (
      SELECT id FROM loyalty_accounts WHERE user_id = auth.uid()
    )
    OR referee_user_id = auth.uid()
  );

-- All mutations go through service_role API only (no direct client writes)
-- This prevents point manipulation from the browser.
```

### Supabase Functions (PL/pgSQL)

```sql
-- ── fn_earn_points ─────────────────────────────────────────────────────────────
-- Called by API route handler using service_role client.
-- Idempotent: same idempotency_key is a no-op.
CREATE OR REPLACE FUNCTION fn_earn_points(
  p_user_id         UUID,
  p_type            TEXT,
  p_points_raw      INTEGER,   -- before tier multiplier
  p_reference_id    TEXT,
  p_reference_type  TEXT,
  p_idempotency_key TEXT,
  p_expires_days    INTEGER    -- NULL = no expiry
)
RETURNS TABLE (
  new_balance       INTEGER,
  new_tier          TEXT,
  points_credited   INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_account       loyalty_accounts%ROWTYPE;
  v_multiplier    NUMERIC := 1.0;
  v_points_final  INTEGER;
  v_expires_at    TIMESTAMPTZ;
  v_new_tier      TEXT;
BEGIN
  -- Idempotency guard
  IF EXISTS (
    SELECT 1 FROM loyalty_transactions
    WHERE idempotency_key = p_idempotency_key
  ) THEN
    SELECT current_points, tier INTO v_account.current_points, v_account.tier
    FROM loyalty_accounts WHERE user_id = p_user_id;
    RETURN QUERY SELECT v_account.current_points, v_account.tier, 0;
    RETURN;
  END IF;

  -- Lock account row for this transaction
  SELECT * INTO v_account FROM loyalty_accounts
  WHERE user_id = p_user_id FOR UPDATE;

  IF NOT FOUND THEN
    -- Auto-create account on first earn
    INSERT INTO loyalty_accounts (user_id) VALUES (p_user_id)
    RETURNING * INTO v_account;
  END IF;

  IF v_account.is_fraud_flagged THEN
    RAISE EXCEPTION 'Account flagged for fraud review';
  END IF;

  -- Tier multiplier
  v_multiplier := CASE v_account.tier
    WHEN 'gold'     THEN 1.25
    WHEN 'platinum' THEN 1.5
    ELSE                 1.0
  END;

  v_points_final := FLOOR(p_points_raw * v_multiplier)::INTEGER;

  -- Expiry
  v_expires_at := CASE
    WHEN p_expires_days IS NULL THEN NULL
    ELSE NOW() + (p_expires_days || ' days')::INTERVAL
  END;

  -- Insert ledger row
  INSERT INTO loyalty_transactions (
    account_id, type, points, balance_after, reference_id,
    reference_type, expires_at, idempotency_key
  )
  VALUES (
    v_account.id, p_type, v_points_final,
    v_account.current_points + v_points_final,
    p_reference_id, p_reference_type, v_expires_at, p_idempotency_key
  );

  -- Update account balance & lifetime
  UPDATE loyalty_accounts SET
    current_points  = current_points + v_points_final,
    lifetime_points = lifetime_points + v_points_final,
    updated_at      = NOW()
  WHERE id = v_account.id
  RETURNING current_points, tier INTO v_account.current_points, v_account.tier;

  -- Recalculate tier
  v_new_tier := CASE
    WHEN v_account.lifetime_points >= 5000 THEN 'platinum'
    WHEN v_account.lifetime_points >= 1000 THEN 'gold'
    ELSE 'silver'
  END;

  IF v_new_tier <> v_account.tier THEN
    UPDATE loyalty_accounts SET tier = v_new_tier, tier_updated_at = NOW()
    WHERE id = v_account.id;
  END IF;

  RETURN QUERY SELECT v_account.current_points, v_new_tier, v_points_final;
END;
$$;

-- ── fn_redeem_points ───────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION fn_redeem_points(
  p_user_id           UUID,
  p_points_to_redeem  INTEGER,
  p_order_reference   TEXT,
  p_idempotency_key   TEXT
)
RETURNS TABLE (
  success       BOOLEAN,
  rupee_value   NUMERIC,
  new_balance   INTEGER,
  error_msg     TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_account       loyalty_accounts%ROWTYPE;
  v_rupee_value   NUMERIC;
  v_redemption_id UUID;
BEGIN
  SELECT * INTO v_account FROM loyalty_accounts
  WHERE user_id = p_user_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 0::NUMERIC, 0, 'Account not found';
    RETURN;
  END IF;

  IF v_account.is_fraud_flagged THEN
    RETURN QUERY SELECT false, 0::NUMERIC, v_account.current_points, 'Account under review';
    RETURN;
  END IF;

  -- Minimum redemption: 100 points
  IF p_points_to_redeem < 100 THEN
    RETURN QUERY SELECT false, 0::NUMERIC, v_account.current_points, 'Minimum redemption is 100 points';
    RETURN;
  END IF;

  IF v_account.current_points < p_points_to_redeem THEN
    RETURN QUERY SELECT false, 0::NUMERIC, v_account.current_points, 'Insufficient points';
    RETURN;
  END IF;

  v_rupee_value := (p_points_to_redeem / 10.0)::NUMERIC;  -- ₹1 per 10 points

  -- Insert redemption record
  INSERT INTO loyalty_redemptions (
    account_id, points_redeemed, rupee_value, order_reference, status
  )
  VALUES (v_account.id, p_points_to_redeem, v_rupee_value, p_order_reference, 'applied')
  RETURNING id INTO v_redemption_id;

  -- Debit ledger
  INSERT INTO loyalty_transactions (
    account_id, type, points, balance_after, reference_id,
    reference_type, idempotency_key
  )
  VALUES (
    v_account.id, 'redeem', -p_points_to_redeem,
    v_account.current_points - p_points_to_redeem,
    v_redemption_id::TEXT, 'redemption', p_idempotency_key
  );

  -- Debit account
  UPDATE loyalty_accounts
  SET current_points = current_points - p_points_to_redeem, updated_at = NOW()
  WHERE id = v_account.id;

  RETURN QUERY SELECT true, v_rupee_value, v_account.current_points - p_points_to_redeem, NULL::TEXT;
END;
$$;

-- ── fn_expire_stale_points ─────────────────────────────────────────────────────
-- Scheduled daily via pg_cron: SELECT cron.schedule('0 2 * * *', 'SELECT fn_expire_stale_points()');
CREATE OR REPLACE FUNCTION fn_expire_stale_points()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT
      account_id,
      SUM(points) AS expiring_points
    FROM loyalty_transactions
    WHERE expires_at <= NOW()
      AND expires_at IS NOT NULL
      AND points > 0
      -- Exclude already-expired (use idempotency_key pattern)
      AND idempotency_key NOT LIKE 'expire_%'
    GROUP BY account_id
  LOOP
    -- Only expire up to the current balance (avoid going negative)
    DECLARE
      v_balance INTEGER;
      v_to_expire INTEGER;
    BEGIN
      SELECT current_points INTO v_balance FROM loyalty_accounts
      WHERE id = rec.account_id FOR UPDATE;

      v_to_expire := LEAST(rec.expiring_points, v_balance);

      IF v_to_expire > 0 THEN
        INSERT INTO loyalty_transactions (
          account_id, type, points, balance_after,
          reference_type, idempotency_key
        )
        VALUES (
          rec.account_id, 'expire', -v_to_expire,
          v_balance - v_to_expire, 'system',
          'expire_' || rec.account_id || '_' || DATE_TRUNC('day', NOW())
        )
        ON CONFLICT (idempotency_key) DO NOTHING;

        UPDATE loyalty_accounts
        SET current_points = current_points - v_to_expire, updated_at = NOW()
        WHERE id = rec.account_id;
      END IF;
    END;
  END LOOP;
END;
$$;
```

---

## API Design

### POST /api/loyalty/earn

**Purpose:** Credit points after a confirmed order, review approval, or referral completion.

**Auth:** `service_role` JWT (called from server-side webhook/route handler only — never from browser).

**Request:**
```typescript
interface EarnPointsRequest {
  userId: string;           // Supabase auth.users UUID
  type: 'earn_purchase' | 'earn_review' | 'earn_referral' | 'earn_referral_received' | 'earn_birthday';
  referenceId: string;      // orderId, reviewId, referralCode
  referenceType: string;
  orderAmountInr?: number;  // required for earn_purchase
  idempotencyKey: string;   // e.g., `order_${orderId}_earn`
}
```

**Response 200:**
```typescript
interface EarnPointsResponse {
  pointsCredited: number;
  newBalance: number;
  newTier: 'silver' | 'gold' | 'platinum';
  tierUpgraded: boolean;
}
```

**Error Responses:**
| Code | Body | Meaning |
|------|------|---------|
| 400  | `{ error: "INVALID_TYPE" }` | Unknown earn type |
| 409  | `{ error: "DUPLICATE_IDEMPOTENCY" }` | Already processed |
| 403  | `{ error: "FRAUD_FLAGGED" }` | Account locked |
| 500  | `{ error: "DB_ERROR", detail: "..." }` | Supabase failure |

---

### GET /api/loyalty/balance

**Auth:** User JWT (reads own account only via RLS).

**Response 200:**
```typescript
interface BalanceResponse {
  currentPoints: number;
  lifetimePoints: number;
  tier: 'silver' | 'gold' | 'platinum';
  pointsToNextTier: number | null;    // null for platinum
  nextTier: string | null;
  expiringPoints: number;             // sum expiring within 30 days
  expiringBy: string | null;          // ISO date of next expiry batch
  redemptionValue: number;            // currentPoints / 10 (INR)
}
```

---

### POST /api/loyalty/redeem

**Auth:** User JWT.

**Request:**
```typescript
interface RedeemRequest {
  pointsToRedeem: number;   // must be multiple of 10, min 100
  orderReference: string;   // checkout session token
  idempotencyKey: string;
}
```

**Response 200:**
```typescript
interface RedeemResponse {
  success: true;
  rupeeDiscount: number;    // INR
  newBalance: number;
  redemptionId: string;
}
```

**Validation Rules:**
- `pointsToRedeem` minimum: 100 (= ₹10 discount)
- `pointsToRedeem` maximum per order: `MIN(currentPoints, orderSubtotal * 10 * 0.5)` — max 50% of order value
- Order reference expires in 30 minutes (pending redemption TTL)

---

### POST /api/loyalty/referral/generate

**Auth:** User JWT.

**Response 200:**
```typescript
interface ReferralCodeResponse {
  code: string;          // e.g., "JOJE-PRIYA-3X7K"
  shareUrl: string;      // https://jojewells.com/?ref=JOJE-PRIYA-3X7K
  whatsappShareText: string;
}
```

---

### POST /api/loyalty/referral/apply

**Auth:** User JWT (referee applying a code).

**Request:** `{ code: string }`

**Response 200:** `{ applied: true, bonusPointsOnFirstPurchase: 100 }`

**Errors:**
- `409 ALREADY_REFERRED` — user already has a referrer
- `400 OWN_CODE` — cannot use own referral code
- `404 CODE_NOT_FOUND`

---

## Component Architecture

```typescript
// ── usePoints Hook ────────────────────────────────────────────────────────────
// hooks/usePoints.ts
interface UsePointsReturn {
  balance: number;
  tier: 'silver' | 'gold' | 'platinum';
  lifetimePoints: number;
  pointsToNextTier: number | null;
  expiringPoints: number;
  redemptionValueInr: number;
  isLoading: boolean;
  refetch: () => void;
}

// ── PointsBadge ───────────────────────────────────────────────────────────────
// components/loyalty/PointsBadge.tsx
// Shown in Navbar and cart header
interface PointsBadgeProps {
  points: number;
  tier: 'silver' | 'gold' | 'platinum';
  compact?: boolean;   // true = icon + number only (mobile nav)
}

// ── TierProgressBar ───────────────────────────────────────────────────────────
// components/loyalty/TierProgressBar.tsx
interface TierProgressBarProps {
  currentTier: 'silver' | 'gold' | 'platinum';
  lifetimePoints: number;
  pointsToNextTier: number | null;
  size?: 'sm' | 'md' | 'lg';
}

// ── PointsEstimator ───────────────────────────────────────────────────────────
// components/loyalty/PointsEstimator.tsx
// Shown in cart OrderSummary — "You'll earn X points from this order"
interface PointsEstimatorProps {
  orderAmountInr: number;
  tier: 'silver' | 'gold' | 'platinum';
}

// ── RedemptionWidget ──────────────────────────────────────────────────────────
// components/loyalty/RedemptionWidget.tsx
// Shown at checkout below CouponInput
interface RedemptionWidgetProps {
  availablePoints: number;
  orderSubtotalInr: number;
  onApply: (pointsToRedeem: number, rupeeDiscount: number) => void;
  onRemove: () => void;
  appliedPoints: number | null;
}

// ── AccountLoyaltyDashboard ───────────────────────────────────────────────────
// components/loyalty/AccountLoyaltyDashboard.tsx
// Full account page section
interface AccountLoyaltyDashboardProps {
  userId: string;
}
// Renders: PointsBadge + TierProgressBar + transaction history table + referral widget

// ── ReferralWidget ────────────────────────────────────────────────────────────
// components/loyalty/ReferralWidget.tsx
interface ReferralWidgetProps {
  referralCode: string;
  referralUrl: string;
  referralCount: number;    // how many friends referred
  pendingBonuses: number;   // points awaiting referee first purchase
}

// ── LoyaltyTransactionHistory ─────────────────────────────────────────────────
// components/loyalty/LoyaltyTransactionHistory.tsx
interface LoyaltyTransactionHistoryProps {
  accountId: string;
  pageSize?: number;  // default 10
}
// Each row shows: date, type label, +/- points, balance after, reference link
```

---

## Implementation Phases

### Phase 1 — MVP (2 weeks)

**Goal:** Points earning on purchase + balance display + basic redemption at checkout.

- [ ] Supabase schema migration (all tables above)
- [ ] `fn_earn_points` and `fn_redeem_points` PL/pgSQL functions
- [ ] RLS policies
- [ ] `POST /api/loyalty/earn` route (triggered from WhatsApp checkout confirmation webhook)
- [ ] `GET /api/loyalty/balance` route
- [ ] `POST /api/loyalty/redeem` route
- [ ] `usePoints` hook
- [ ] `PointsBadge` in Navbar (shows points if logged in)
- [ ] `PointsEstimator` in cart `OrderSummary`
- [ ] `RedemptionWidget` in cart page (alongside existing `CouponInput`)
- [ ] Integration test: place simulated order → verify points credited → redeem → verify debit

**Acceptance:** User can earn points on purchase and redeem them at checkout for a rupee discount. Balance updates within 60 seconds of order confirmation.

### Phase 2 — Enhanced (2 weeks)

- [ ] Tier system (Silver/Gold/Platinum) with upgrade/downgrade logic
- [ ] `TierProgressBar` component
- [ ] Review earn (`POST /api/loyalty/earn` with type `earn_review` — called from review moderation approval)
- [ ] Referral code generation + application APIs
- [ ] `ReferralWidget` component
- [ ] `AccountLoyaltyDashboard` page at `/account/rewards`
- [ ] `LoyaltyTransactionHistory` with pagination
- [ ] WhatsApp notification on tier upgrade (using existing FloatingWhatsAppButton pattern)
- [ ] Birthday bonus (manual trigger from admin panel or cron on birth month)

**Acceptance:** All tier calculations correct. Referral chain credits both parties only after referee's first purchase.

### Phase 3 — Advanced (3 weeks)

- [ ] `fn_expire_stale_points` + pg_cron schedule
- [ ] Fraud detection: velocity checks (>500 points earned in 24h triggers flag), duplicate IP review detection
- [ ] Admin dashboard: total points liability, fraud queue, manual adjust API
- [ ] A/B test: 1 pt per ₹10 vs 2 pts per ₹10 — measure repeat purchase rate delta
- [ ] Firebase push notification on near-expiry (7 days before expiry)
- [ ] Gamification: streak bonuses (3 purchases in 90 days = 500 bonus points)
- [ ] Schema.org Loyalty Program structured data on `/account/rewards` page

---

## Definition of Done

| # | Criterion | Measurement |
|---|-----------|-------------|
| 1 | Points are credited within 60 seconds of order confirmation | Monitored via Supabase function execution logs |
| 2 | Redemption is idempotent — same key never double-debits | Integration test with concurrent requests |
| 3 | Tier recalculates correctly on every earn event | Unit tests for all tier boundary values |
| 4 | Expiry cron runs daily and never sets balance below 0 | Simulation test with synthetic expired transactions |
| 5 | RLS prevents cross-user data access | Supabase RLS test suite |
| 6 | `RedemptionWidget` blocks redemption > 50% of order value | E2E test in cart |
| 7 | Fraud-flagged accounts cannot earn or redeem | API returns 403 with correct error |
| 8 | Zero points liability miscalculation | Balance = SUM(transaction.points) for each account (reconciliation query runs nightly) |

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Double-credit on order retry | High | High | Idempotency key (orderId-based) enforced at DB level with UNIQUE constraint |
| Points manipulation via browser console/curl | High | High | All mutations via service_role API only; RLS blocks direct client writes |
| Points liability grows faster than revenue | Medium | High | Maximum redemption cap per order (50%); monthly liability report |
| Tier downgrade creates bad UX | Low | Medium | Downgrade only on account birthday (annual review), not on point expiry |
| Referral fraud (self-referral via multiple accounts) | Medium | Medium | Email domain dedup + IP fingerprint check before applying referral code |
| Supabase function timeout on large expiry batch | Low | Medium | Paginate expiry function in batches of 500 accounts per cron run |
| Birthday bonus fires multiple times | Low | High | Idempotency key: `birthday_${userId}_${year}` |

---

## Estimated Effort

| Phase | Backend | Frontend | QA | Total |
|-------|---------|----------|----|-------|
| Phase 1 MVP | 6 days | 4 days | 2 days | **12 days** |
| Phase 2 Enhanced | 5 days | 5 days | 2 days | **12 days** |
| Phase 3 Advanced | 7 days | 3 days | 3 days | **13 days** |
| **Total** | **18 days** | **12 days** | **7 days** | **37 days** |

Assumes 1 full-stack engineer + 0.5 QA engineer. Backend effort includes Supabase schema, RLS, functions, and API routes.
