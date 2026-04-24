# TRY_AT_HOME — Feature Design Document
**JOJEWELLS | Version 1.0 | Author: Engineering Team | Date: 2026-04-23**

---

## Executive Summary

The "Try at Home" feature allows JOJEWELLS customers in serviceable pincodes to book a home trial appointment for up to 5 pieces of jewellery. A trained JOJEWELLS executive visits the customer's address with the physical items during the selected time slot. The customer may try the pieces, decide what to purchase, and pay on the spot via UPI or cash. Unselected items are returned. This feature directly addresses the highest-friction barrier in online jewellery commerce: the customer's inability to physically assess weight, finish, and fit before committing ₹3,000–₹30,000.

For JOJEWELLS, which is based out of Bhimavaram (Andhra Pradesh) and serves a local and regional customer base, home trials are operationally feasible within a 25-km radius. The feature will drive significant conversion lift for high-value items (necklace sets, bridal jewellery) where online images are insufficient for purchase confidence. The system must handle the full lifecycle: slot availability management, inventory soft-reservation (preventing the same piece from being booked for two simultaneous trials), WhatsApp-based confirmations, and cancellation/rescheduling with appropriate notice periods. All booking data lives in Supabase with RLS ensuring customers can only see their own appointments.

---

## User Stories

1. **As a customer browsing a necklace set priced at ₹8,500**, I want to see a "Try at Home" button on the product page (if my pincode is serviceable), so that I can experience it before buying.
2. **As a customer booking a trial**, I want to select up to 5 items across different product pages and then choose a time slot for all of them together, so that the executive brings everything in one visit.
3. **As a customer**, I want to receive a WhatsApp confirmation with the appointment date, time, executive's name, and a list of items, within 2 minutes of booking.
4. **As a customer**, I want to reschedule my appointment up to 4 hours before the scheduled time, without calling anyone.
5. **As a customer who cancelled**, I want confirmation that the items are back on general availability, so that I know I am not blocking others.
6. **As a customer in an unserviceable pincode**, I want a clear message telling me which nearby pincodes are serviceable, or an option to be notified when my area is added.
7. **As the store owner/admin**, I want to see all upcoming appointments in a calendar view, with the items reserved for each booking, so that I can prepare for the day.
8. **As the store owner**, I want items reserved for a trial to be automatically released back to inventory if the booking is cancelled or if the trial window passes without a purchase.

---

## Technical Architecture

```
┌───────────────────────────────────────────────────────────────────────────┐
│                            CLIENT LAYER                                   │
│                                                                           │
│  ProductPage                Cart Page               /try-at-home          │
│  ┌──────────────────┐       ┌──────────────────┐   ┌───────────────────┐  │
│  │ TryAtHomeButton  │──────>│ TrialCartWidget  │──>│ BookingCalendar   │  │
│  │ (pincode-gated)  │       │ (up to 5 items)  │   │ SlotPicker        │  │
│  └──────────────────┘       └──────────────────┘   │ AddressForm       │  │
│                                                     │ ConfirmBooking    │  │
│                                                     └───────┬───────────┘  │
│                                                             │              │
│                                              useTrialBooking() hook        │
└─────────────────────────────────────────────────────────────┼─────────────┘
                                                              │
┌─────────────────────────────────────────────────────────────▼─────────────┐
│                     API LAYER (Next.js Route Handlers)                    │
│                                                                           │
│  GET  /api/trial/serviceability?pincode=534201                            │
│  GET  /api/trial/slots?date=2026-05-01&pincode=534201                     │
│  POST /api/trial/bookings          (create booking)                       │
│  GET  /api/trial/bookings/:id      (get booking details)                  │
│  PATCH /api/trial/bookings/:id     (reschedule / cancel)                  │
│  POST /api/trial/bookings/:id/complete  (mark items purchased)            │
│  GET  /api/trial/admin/calendar    (admin: all bookings for date range)   │
└────────────────────────────────────────────────────┬──────────────────────┘
                                                     │
┌────────────────────────────────────────────────────▼──────────────────────┐
│                              SUPABASE                                     │
│                                                                           │
│  ┌──────────────────────┐   ┌─────────────────────┐   ┌────────────────┐ │
│  │ trial_serviceability │   │ trial_slots          │   │ trial_bookings │ │
│  │ (pincode lookup)     │   │ (calendar + capacity)│   │ (appointments) │ │
│  └──────────────────────┘   └─────────────────────┘   └────────────────┘ │
│  ┌──────────────────────┐   ┌─────────────────────────────────────────┐  │
│  │ trial_booking_items  │   │ inventory_reservations                  │  │
│  │ (items per booking)  │   │ (soft-lock during trial period)         │  │
│  └──────────────────────┘   └─────────────────────────────────────────┘  │
│  ┌──────────────────────────────────────────────────────────────────────┐ │
│  │  Supabase Cron: release expired reservations (every 15 min)          │ │
│  └──────────────────────────────────────────────────────────────────────┘ │
└───────────────────────────────────────────────────────────────────────────┘
                    │                          │
         WhatsApp Notification          Supabase Realtime
         (wa.me deep link or           (admin calendar live update)
         WhatsApp Business API)
```

---

## Database Schema

```sql
-- ── trial_serviceability ───────────────────────────────────────────────────────
-- Which pincodes we service for home trials.
CREATE TABLE trial_serviceability (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pincode           TEXT NOT NULL UNIQUE,
  area_name         TEXT NOT NULL,          -- "Bhimavaram Central", "Tanuku"
  is_active         BOOLEAN NOT NULL DEFAULT true,
  max_slots_per_day INTEGER NOT NULL DEFAULT 4,
  advance_booking_days INTEGER NOT NULL DEFAULT 7,   -- how many days ahead bookable
  same_day_cutoff_hour INTEGER NOT NULL DEFAULT 10,  -- before 10am = same day eligible
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_serviceability_pincode ON trial_serviceability(pincode);
CREATE INDEX idx_serviceability_active ON trial_serviceability(is_active) WHERE is_active = true;

-- Seed data
INSERT INTO trial_serviceability (pincode, area_name, max_slots_per_day) VALUES
  ('534201', 'Bhimavaram Central', 6),
  ('534202', 'Bhimavaram West', 4),
  ('534209', 'Bhimavaram East', 4),
  ('534211', 'Tanuku', 3),
  ('534101', 'Narsapur', 3);

-- ── trial_slots ────────────────────────────────────────────────────────────────
-- Available time slots per day per pincode zone.
-- Generated dynamically or seeded for 30 days out by admin.
CREATE TABLE trial_slots (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slot_date         DATE NOT NULL,
  start_time        TIME NOT NULL,          -- e.g. 10:00, 12:00, 14:00, 16:00
  end_time          TIME NOT NULL,          -- start_time + 90 minutes
  pincode_zone      TEXT NOT NULL,          -- matches trial_serviceability.pincode or zone group
  capacity          INTEGER NOT NULL DEFAULT 1,  -- simultaneous bookings in this slot (usually 1)
  bookings_count    INTEGER NOT NULL DEFAULT 0,
  is_blocked        BOOLEAN NOT NULL DEFAULT false,  -- admin can block holiday slots
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (slot_date, start_time, pincode_zone)
);

CREATE INDEX idx_trial_slots_date_zone ON trial_slots(slot_date, pincode_zone);
CREATE INDEX idx_trial_slots_available ON trial_slots(slot_date, pincode_zone)
  WHERE is_blocked = false AND bookings_count < capacity;

-- ── trial_bookings ─────────────────────────────────────────────────────────────
CREATE TABLE trial_bookings (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_ref       TEXT NOT NULL UNIQUE,   -- human-readable: "TRY-20260501-7K3M"
  user_id           UUID REFERENCES auth.users(id),  -- NULL if guest (phone-based)
  customer_name     TEXT NOT NULL,
  customer_phone    TEXT NOT NULL,          -- 10-digit, validated
  customer_address  JSONB NOT NULL,         -- { line1, line2, city, state, pincode }
  pincode           TEXT NOT NULL,
  slot_id           UUID NOT NULL REFERENCES trial_slots(id),
  slot_date         DATE NOT NULL,          -- denormalised for query convenience
  slot_start_time   TIME NOT NULL,
  slot_end_time     TIME NOT NULL,
  status            TEXT NOT NULL DEFAULT 'confirmed'
                    CHECK (status IN (
                      'confirmed', 'en_route', 'in_progress',
                      'completed', 'cancelled', 'no_show'
                    )),
  total_items       INTEGER NOT NULL CHECK (total_items BETWEEN 1 AND 5),
  executive_name    TEXT,                   -- assigned by admin
  executive_phone   TEXT,
  cancellation_reason TEXT,
  whatsapp_sent     BOOLEAN NOT NULL DEFAULT false,
  whatsapp_sent_at  TIMESTAMPTZ,
  reminder_sent     BOOLEAN NOT NULL DEFAULT false,  -- 2h before slot
  notes             TEXT,
  completed_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bookings_user_id ON trial_bookings(user_id);
CREATE INDEX idx_bookings_status ON trial_bookings(status);
CREATE INDEX idx_bookings_slot_date ON trial_bookings(slot_date);
CREATE INDEX idx_bookings_pincode ON trial_bookings(pincode);
CREATE INDEX idx_bookings_phone ON trial_bookings(customer_phone);

-- ── trial_booking_items ────────────────────────────────────────────────────────
CREATE TABLE trial_booking_items (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id        UUID NOT NULL REFERENCES trial_bookings(id) ON DELETE CASCADE,
  product_id        TEXT NOT NULL,          -- matches products.json id (or future products table)
  product_name      TEXT NOT NULL,          -- denormalised snapshot
  product_price_inr INTEGER NOT NULL,
  image_url         TEXT,
  purchase_status   TEXT NOT NULL DEFAULT 'pending'
                    CHECK (purchase_status IN ('pending', 'purchased', 'returned')),
  purchased_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_booking_items_booking_id ON trial_booking_items(booking_id);
CREATE INDEX idx_booking_items_product_id ON trial_booking_items(product_id);

-- ── inventory_reservations ─────────────────────────────────────────────────────
-- Soft-lock: prevents same product from being in two active trial bookings.
-- A product is "available for trial" only if no active reservation exists for it.
CREATE TABLE inventory_reservations (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id        TEXT NOT NULL,
  booking_id        UUID NOT NULL REFERENCES trial_bookings(id) ON DELETE CASCADE,
  reserved_from     TIMESTAMPTZ NOT NULL,   -- slot start time
  reserved_until    TIMESTAMPTZ NOT NULL,   -- slot end time + 2h buffer
  status            TEXT NOT NULL DEFAULT 'active'
                    CHECK (status IN ('active', 'released', 'converted_to_sale')),
  released_at       TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, booking_id)
);

CREATE INDEX idx_reservations_product_id ON inventory_reservations(product_id, status);
CREATE INDEX idx_reservations_released_until ON inventory_reservations(reserved_until)
  WHERE status = 'active';

-- ── trial_waitlist ─────────────────────────────────────────────────────────────
-- For unserviceable pincodes: collect interest for future expansion.
CREATE TABLE trial_waitlist (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email             TEXT,
  phone             TEXT,
  pincode           TEXT NOT NULL,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (phone, pincode)
);
```

### RLS Policies

```sql
ALTER TABLE trial_bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE trial_booking_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory_reservations ENABLE ROW LEVEL SECURITY;

-- Customers read only their own bookings
CREATE POLICY "customers_read_own_bookings"
  ON trial_bookings FOR SELECT
  USING (auth.uid() = user_id OR customer_phone = current_setting('request.jwt.claims', true)::json->>'phone');

-- Public read: serviceability and slots (needed for slot picker)
ALTER TABLE trial_serviceability ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public_read_serviceability"
  ON trial_serviceability FOR SELECT USING (true);

CREATE POLICY "public_read_slots"
  ON trial_slots FOR SELECT USING (true);

-- All writes go through service_role API
```

### Supabase Function — Atomic Booking

```sql
CREATE OR REPLACE FUNCTION fn_create_trial_booking(
  p_slot_id         UUID,
  p_user_id         UUID,
  p_customer_name   TEXT,
  p_customer_phone  TEXT,
  p_customer_address JSONB,
  p_product_ids     TEXT[],  -- array of product IDs
  p_product_snapshots JSONB  -- array of {id, name, price, image}
)
RETURNS TABLE (
  booking_id    UUID,
  booking_ref   TEXT,
  success       BOOLEAN,
  error_msg     TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_slot          trial_slots%ROWTYPE;
  v_booking_id    UUID;
  v_booking_ref   TEXT;
  v_pid           TEXT;
  v_product       JSONB;
BEGIN
  -- Lock the slot row
  SELECT * INTO v_slot FROM trial_slots WHERE id = p_slot_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT NULL::UUID, NULL::TEXT, false, 'Slot not found';
    RETURN;
  END IF;

  IF v_slot.is_blocked OR v_slot.bookings_count >= v_slot.capacity THEN
    RETURN QUERY SELECT NULL::UUID, NULL::TEXT, false, 'Slot no longer available';
    RETURN;
  END IF;

  -- Check no product is already reserved for this slot window
  FOREACH v_pid IN ARRAY p_product_ids LOOP
    IF EXISTS (
      SELECT 1 FROM inventory_reservations ir
      JOIN trial_bookings tb ON tb.id = ir.booking_id
      WHERE ir.product_id = v_pid
        AND ir.status = 'active'
        AND ir.reserved_until > NOW()
        AND tb.slot_date = v_slot.slot_date
    ) THEN
      RETURN QUERY SELECT NULL::UUID, NULL::TEXT, false,
        'Item ' || v_pid || ' is already reserved for another booking on this date';
      RETURN;
    END IF;
  END LOOP;

  -- Generate booking reference
  v_booking_ref := 'TRY-' || TO_CHAR(v_slot.slot_date, 'YYYYMMDD') || '-'
    || UPPER(SUBSTRING(gen_random_uuid()::TEXT FROM 1 FOR 4));

  -- Create booking
  INSERT INTO trial_bookings (
    booking_ref, user_id, customer_name, customer_phone,
    customer_address, pincode, slot_id, slot_date,
    slot_start_time, slot_end_time, total_items
  )
  VALUES (
    v_booking_ref, p_user_id, p_customer_name, p_customer_phone,
    p_customer_address,
    p_customer_address->>'pincode',
    p_slot_id, v_slot.slot_date,
    v_slot.start_time, v_slot.end_time,
    array_length(p_product_ids, 1)
  )
  RETURNING id INTO v_booking_id;

  -- Insert booking items & create reservations
  FOR i IN 1..array_length(p_product_ids, 1) LOOP
    v_pid := p_product_ids[i];
    v_product := p_product_snapshots->>(i-1);

    INSERT INTO trial_booking_items (
      booking_id, product_id, product_name, product_price_inr, image_url
    ) VALUES (
      v_booking_id, v_pid,
      v_product->>'name',
      (v_product->>'price')::INTEGER,
      v_product->>'image'
    );

    INSERT INTO inventory_reservations (
      product_id, booking_id, reserved_from, reserved_until
    ) VALUES (
      v_pid, v_booking_id,
      (v_slot.slot_date + v_slot.start_time)::TIMESTAMPTZ,
      (v_slot.slot_date + v_slot.end_time)::TIMESTAMPTZ + INTERVAL '2 hours'
    );
  END LOOP;

  -- Increment slot bookings count
  UPDATE trial_slots SET bookings_count = bookings_count + 1 WHERE id = p_slot_id;

  RETURN QUERY SELECT v_booking_id, v_booking_ref, true, NULL::TEXT;
END;
$$;

-- ── Cron: release expired reservations ────────────────────────────────────────
-- SELECT cron.schedule('*/15 * * * *', 'SELECT fn_release_expired_reservations()');
CREATE OR REPLACE FUNCTION fn_release_expired_reservations()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE inventory_reservations
  SET status = 'released', released_at = NOW()
  WHERE status = 'active'
    AND reserved_until < NOW();

  -- Also release reservations for cancelled bookings
  UPDATE inventory_reservations ir
  SET status = 'released', released_at = NOW()
  FROM trial_bookings tb
  WHERE ir.booking_id = tb.id
    AND tb.status IN ('cancelled', 'no_show')
    AND ir.status = 'active';
END;
$$;
```

---

## API Design

### GET /api/trial/serviceability

**Request:** `?pincode=534201`

**Response 200:**
```typescript
interface ServiceabilityResponse {
  serviceable: boolean;
  pincode: string;
  areaName?: string;
  advanceBookingDays?: number;
  nearbyServiceablePincodes?: Array<{ pincode: string; areaName: string }>;
  waitlistAvailable: boolean;  // true if not serviceable but waitlist open
}
```

---

### GET /api/trial/slots

**Request:** `?date=2026-05-01&pincode=534201`

**Response 200:**
```typescript
interface SlotsResponse {
  date: string;         // ISO date
  slots: Array<{
    id: string;
    startTime: string;  // "10:00"
    endTime: string;    // "11:30"
    available: boolean;
    displayLabel: string;  // "10:00 AM – 11:30 AM"
  }>;
  availableDates: string[];  // next 7 days with availability
}
```

---

### POST /api/trial/bookings

**Auth:** Optional (guest by phone; authenticated by JWT).

**Request:**
```typescript
interface CreateBookingRequest {
  slotId: string;
  customerName: string;
  customerPhone: string;         // validated: 10-digit Indian number
  customerAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
  };
  items: Array<{
    productId: string;
    productName: string;         // snapshot
    productPriceInr: number;
    imageUrl?: string;
  }>;
}
```

**Validation:**
- `items.length` between 1 and 5
- `customerPhone` matches `/^[6-9]\d{9}$/`
- Slot must be at least 4 hours in the future (no same-hour bookings)
- Pincode must be serviceable
- No existing confirmed booking for same phone + overlapping slot date

**Response 201:**
```typescript
interface CreateBookingResponse {
  bookingId: string;
  bookingRef: string;            // "TRY-20260501-7K3M"
  slotDate: string;
  slotStartTime: string;
  slotEndTime: string;
  whatsappConfirmationUrl: string;  // pre-built wa.me URL
  itemCount: number;
}
```

---

### PATCH /api/trial/bookings/:id

**Auth:** User JWT or phone-verified guest session.

**Request (reschedule):**
```typescript
interface RescheduleRequest {
  action: 'reschedule';
  newSlotId: string;
}
```

**Request (cancel):**
```typescript
interface CancelRequest {
  action: 'cancel';
  reason?: string;
}
```

**Validation:**
- Reschedule: allowed only if slot_start_time is more than 4 hours away
- Cancel: allowed only if slot_start_time is more than 2 hours away
- Status must be `confirmed` or `en_route` (not `in_progress` or `completed`)

**Response 200:**
```typescript
interface UpdateBookingResponse {
  success: true;
  bookingRef: string;
  newStatus: string;
  newSlotDate?: string;
  newSlotStartTime?: string;
  whatsappUpdateUrl?: string;
}
```

---

### POST /api/trial/bookings/:id/complete

**Auth:** Admin/service_role only.

**Request:**
```typescript
interface CompleteBookingRequest {
  purchasedProductIds: string[];   // subset of booked items
  paymentMethod?: 'upi' | 'cash';
  paymentAmount?: number;          // total INR paid
}
```

**Actions taken by this endpoint:**
1. Mark `purchase_status = 'purchased'` for purchased items
2. Mark `purchase_status = 'returned'` for unpurchased items
3. Release inventory reservations for returned items
4. Mark reservation as `converted_to_sale` for purchased items
5. Update booking `status = 'completed'`
6. Trigger loyalty points earn for the purchase amount
7. Trigger WhatsApp "Thank you" message

---

## Component Architecture

```typescript
// ── useTrialBooking Hook ──────────────────────────────────────────────────────
// hooks/useTrialBooking.ts
interface UseTrialBookingReturn {
  trialCart: TrialCartItem[];
  addToTrialCart: (product: ProductSnapshot) => void;
  removeFromTrialCart: (productId: string) => void;
  clearTrialCart: () => void;
  isAtCapacity: boolean;     // trialCart.length === 5
  selectedSlot: Slot | null;
  setSelectedSlot: (slot: Slot) => void;
  pincode: string;
  serviceability: ServiceabilityResponse | null;
  checkServiceability: (pincode: string) => Promise<void>;
  createBooking: (details: BookingDetails) => Promise<CreateBookingResponse>;
  bookingStatus: 'idle' | 'creating' | 'success' | 'error';
}

// ── TryAtHomeButton ───────────────────────────────────────────────────────────
// components/trial/TryAtHomeButton.tsx
// Rendered on ProductPage below Add-to-Cart (only if serviceable pincode detected)
interface TryAtHomeButtonProps {
  product: ProductSnapshot;
  userPincode?: string;         // from localStorage or user account
  onAdd: () => void;            // adds to trial cart
  isInTrialCart: boolean;
  isAtCapacity: boolean;
}

// ── TrialCartWidget ───────────────────────────────────────────────────────────
// components/trial/TrialCartWidget.tsx
// Floating or drawer component showing trial cart items
interface TrialCartWidgetProps {
  items: TrialCartItem[];
  onRemove: (productId: string) => void;
  onProceedToBooking: () => void;
  maxItems: 5;
}

// ── PincodeServiceabilityChecker ──────────────────────────────────────────────
// components/trial/PincodeServiceabilityChecker.tsx
// Reuses PincodeChecker pattern from existing components/product/PincodeChecker.tsx
interface PincodeServiceabilityCheckerProps {
  onResult: (result: ServiceabilityResponse) => void;
  initialPincode?: string;
}

// ── BookingCalendar ───────────────────────────────────────────────────────────
// components/trial/BookingCalendar.tsx
interface BookingCalendarProps {
  pincode: string;
  onSlotSelect: (slot: Slot) => void;
  selectedSlot: Slot | null;
  daysToShow?: number;    // default 7
}

// ── SlotPicker ────────────────────────────────────────────────────────────────
// components/trial/SlotPicker.tsx
interface SlotPickerProps {
  slots: SlotResponse[];
  selectedSlotId: string | null;
  onSelect: (slotId: string) => void;
  date: string;
}

// ── BookingConfirmationCard ───────────────────────────────────────────────────
// components/trial/BookingConfirmationCard.tsx
interface BookingConfirmationCardProps {
  bookingRef: string;
  slotDate: string;
  slotStartTime: string;
  items: TrialCartItem[];
  whatsappUrl: string;
  onAddToCalendar?: () => void;  // generates .ics file
}

// ── BookingManagementPanel ────────────────────────────────────────────────────
// components/trial/BookingManagementPanel.tsx
// At /account/trials — list of all user's trial bookings with reschedule/cancel actions
interface BookingManagementPanelProps {
  userId: string;
}

// ── AdminTrialCalendar ────────────────────────────────────────────────────────
// components/trial/AdminTrialCalendar.tsx (admin-only page)
interface AdminTrialCalendarProps {
  dateRange: { from: string; to: string };
  onBookingClick: (bookingId: string) => void;
}
```

---

## WhatsApp Notification Flow

### Booking Confirmation (sent within 2 minutes)

```
Message to customer (wa.me link):

Hello {customerName}! 

Your JOJEWELLS Home Trial is confirmed.

Booking Ref: TRY-20260501-7K3M
Date: 1 May 2026
Time: 10:00 AM – 11:30 AM
Address: {line1, city}

Items we'll bring:
1. Gold Necklace Set — ₹8,500
2. Pearl Earrings — ₹2,200

Our executive will arrive at your doorstep during the slot.
You can try the pieces and pay only for what you love (UPI/Cash).

Need to reschedule or cancel?
Visit: https://jojewells.com/trial/manage/TRY-20260501-7K3M

Or reply "CANCEL TRY-20260501-7K3M" to this message.

JOJEWELLS — Jewellery, Delivered to Your Door
```

### 2-Hour Reminder (automated via Supabase cron + pg_notify)

```
Hi {customerName}, your JOJEWELLS home trial is in 2 hours!
Time: 10:00 AM | Ref: TRY-20260501-7K3M
Our executive {executiveName} will call before arriving.
```

### Implementation

Current WhatsApp integration uses `wa.me` deep links (zero infrastructure). For automated reminders, Phase 2 will integrate WhatsApp Business API (Meta Cloud API) via a simple HTTP POST from a Supabase Edge Function triggered by pg_cron.

```typescript
// lib/whatsapp.ts
export async function sendWhatsAppMessage(phone: string, message: string): Promise<void> {
  if (process.env.WHATSAPP_API_TOKEN) {
    // WhatsApp Business API (Phase 2)
    await fetch(`https://graph.facebook.com/v18.0/${process.env.WHATSAPP_PHONE_ID}/messages`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.WHATSAPP_API_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: `91${phone}`,
        type: 'text',
        text: { body: message },
      }),
    });
  } else {
    // Phase 1 fallback: log for manual sending
    console.log(`[WhatsApp] To: ${phone}\n${message}`);
  }
}
```

---

## Cancellation & Rescheduling Logic

| Action | Condition | Inventory Effect | Slot Effect |
|--------|-----------|-----------------|-------------|
| Cancel (customer) | > 2h before slot | All reservations released | `bookings_count` decremented |
| Cancel (admin) | Any time | All reservations released | `bookings_count` decremented |
| Reschedule (customer) | > 4h before original slot | Reservations moved to new slot time | Old slot decremented, new slot incremented |
| No-show | 2h after slot start, status still `confirmed` | Reservations released by cron | No slot change |
| Complete (some purchased) | Status `in_progress` → `completed` | Purchased items: `converted_to_sale`; Returned: `released` | No change |

---

## Implementation Phases

### Phase 1 — MVP (3 weeks)

- [ ] Supabase schema migration (all tables)
- [ ] `fn_create_trial_booking` atomic function
- [ ] `fn_release_expired_reservations` cron function
- [ ] RLS policies
- [ ] Seed `trial_serviceability` with 5 Bhimavaram-area pincodes
- [ ] Auto-generate slots for next 30 days (admin script)
- [ ] `GET /api/trial/serviceability` route
- [ ] `GET /api/trial/slots` route
- [ ] `POST /api/trial/bookings` route
- [ ] `PATCH /api/trial/bookings/:id` route (cancel only in Phase 1)
- [ ] `TryAtHomeButton` on ProductPage (pincode-gated via localStorage)
- [ ] `TrialCartWidget` (localStorage-backed, separate from main cart)
- [ ] `BookingCalendar` + `SlotPicker`
- [ ] `BookingConfirmationCard` with wa.me WhatsApp link
- [ ] `/try-at-home` page assembling the full booking flow

### Phase 2 — Enhanced (2 weeks)

- [ ] Reschedule flow in `PATCH /api/trial/bookings/:id`
- [ ] `BookingManagementPanel` at `/account/trials`
- [ ] WhatsApp Business API integration for automated reminders (2h before)
- [ ] `POST /api/trial/bookings/:id/complete` for admin
- [ ] `AdminTrialCalendar` at `/admin/trials`
- [ ] Loyalty points trigger on trial purchase
- [ ] `.ics` calendar invite download

### Phase 3 — Advanced (2 weeks)

- [ ] SMS fallback for non-WhatsApp customers (via Twilio/Fast2SMS)
- [ ] Multiple executives support (booking assigned to nearest available exec)
- [ ] Revenue analytics: trial-to-purchase conversion rate per pincode/product/time-slot
- [ ] `trial_waitlist` API + "Notify me" UI for unserviceable pincodes
- [ ] Customer-facing booking tracker (en_route status with live ETA)
- [ ] Integration with Supabase Realtime for admin calendar live updates

---

## Definition of Done

| # | Criterion | Measurement |
|---|-----------|-------------|
| 1 | Inventory reservation prevents same item in two concurrent trial bookings | Concurrent booking test for same product + overlapping date |
| 2 | Slot capacity enforced atomically | Load test: 10 concurrent booking requests for a 1-capacity slot → exactly 1 succeeds |
| 3 | WhatsApp confirmation link generated correctly for every booking | Verify booking_ref, slot time, item list in generated wa.me URL |
| 4 | Expired reservations released within 15 minutes of slot end + 2h buffer | Simulate completed slot → query inventory_reservations status after 15min cron |
| 5 | Cancellation within 2h of slot blocked via API | API returns 400 with `TOO_LATE_TO_CANCEL` error |
| 6 | Pincode serviceability check returns correct result for 5 seeded pincodes | Automated test against each seeded pincode |
| 7 | Guest booking (no auth) works by phone number | Integration test without Authorization header |
| 8 | Trial cart is separate from shopping cart (no cross-contamination) | localStorage key inspection: `joje_trial_cart` vs `joje_cart` |

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| Two customers book same item on same day | High | High | Atomic `fn_create_trial_booking` with `FOR UPDATE` lock on slot |
| Executive no-show / late arrival | Medium | High | 2h-before reminder sent to admin + executive; customer has cancel link |
| Customer refuses to return item | Low | High | Policy: executive does not leave items; items tried in executive's presence |
| Slot inventory (reservation cron) fails silently | Medium | Medium | Alert on cron failure via Supabase log monitoring; manual release API for admin |
| High cancellation rate blocks genuine customers | Medium | Medium | 4h cancellation window; 3+ cancellations in 30 days = restrict booking |
| WhatsApp API cost spike | Low | Low | Rate limit to 1 automated message per booking per event type |
| Unserviceable pincode shown as serviceable (data bug) | Low | Medium | Server-side pincode re-validation on booking create, not just on UI |

---

## Estimated Effort

| Phase | Backend | Frontend | Ops/QA | Total |
|-------|---------|----------|--------|-------|
| Phase 1 MVP | 7 days | 8 days | 3 days | **18 days** |
| Phase 2 Enhanced | 4 days | 4 days | 2 days | **10 days** |
| Phase 3 Advanced | 5 days | 3 days | 2 days | **10 days** |
| **Total** | **16 days** | **15 days** | **7 days** | **38 days** |

Operational note: Phase 1 requires training 1–2 home trial executives and defining the physical SOP (item packaging, payment collection, return documentation) before going live.
