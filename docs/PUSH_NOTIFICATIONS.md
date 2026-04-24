# PUSH_NOTIFICATIONS — Feature Design Document
**JOJEWELLS | Version 1.0 | Author: Engineering Team | Date: 2026-04-23**

---

## Executive Summary

Web Push Notifications are the highest-ROI re-engagement channel for e-commerce brands that cannot yet afford a native mobile app. For JOJEWELLS, a buyer who viewed a gold chain last week but did not purchase can be brought back with a single well-timed "Price dropped 15%" notification — without any recurring cost per notification. The Web Push API (supported in all modern browsers including Chrome, Firefox, Edge, and Safari 16.4+) enables JOJEWELLS to send notifications that appear in the OS notification centre, survive browser closure, and deep-link directly to the relevant product or order page.

The architecture proposed here is intentionally lightweight for a small-catalogue jewellery store: Supabase handles subscription storage and trigger logic, a Next.js API route handles subscription management and test sends, and Supabase scheduled functions handle bulk sends (restocks, new arrivals, sale announcements). The system enforces a hard rate limit of 2 notifications per user per day across all categories, respects per-category opt-out preferences, and handles iOS limitations honestly rather than pretending they do not exist. All notification content is personalised using the behaviour data from the Personalization Engine.

---

## User Stories

1. **As a customer who viewed a product without buying**, I want to receive a push notification if that specific product's price drops by 10% or more, so that I am prompted to complete my purchase.
2. **As a customer who added an item to their wishlist**, I want a notification when that item goes back in stock after being sold out, with a direct link to buy it.
3. **As a customer**, I want granular control over which notification categories I receive (price drops / restocks / new arrivals / order updates), so that I only get relevant messages.
4. **As a customer who opted into push notifications**, I want to be able to revoke permission entirely from within the JOJEWELLS app settings, without going to browser settings.
5. **As a customer who completed an order**, I want a WhatsApp confirmation AND a push notification when my order is dispatched, so that I get the update on whichever channel I am on.
6. **As a customer on iOS using Safari**, I want a clear explanation of the iOS-specific steps required to enable push notifications (Add to Home Screen first), so that I am not confused.
7. **As the store owner**, I want to send a "New collection arrived" push notification to all opted-in users, from an admin panel, with a preview before sending.
8. **As the engineering team**, I want the push system to gracefully skip sending to users whose subscriptions have expired (401 from push service), and auto-clean those entries from the DB.

---

## Technical Architecture

```
┌──────────────────────────────────────────────────────────────────────────────┐
│                            CLIENT LAYER                                      │
│                                                                              │
│  Service Worker (/sw.js)                                                     │
│  ┌─────────────────────────────────────────────────────────────────────────┐ │
│  │  push event handler → show notification with title, body, icon, data   │ │
│  │  notificationclick handler → open/focus window at deep link URL        │ │
│  │  notificationclose handler → log dismiss event                         │ │
│  └────────────────────────────────────────────────────────────────────────-┘ │
│                                                                              │
│  App Components                                                              │
│  ┌──────────────────────┐  ┌─────────────────────────────────────────────┐  │
│  │ NotificationOptIn    │  │ NotificationPreferencesPanel                │  │
│  │ Banner / Modal       │  │ (per-category toggles at /account/notifs)   │  │
│  └────────┬─────────────┘  └──────────────────────┬──────────────────────┘  │
│           └─────────────────────────────────────────┘                        │
│                                                                              │
│                      usePushNotifications() hook                             │
└──────────────────────────────┬───────────────────────────────────────────────┘
                               │ HTTPS
┌──────────────────────────────▼───────────────────────────────────────────────┐
│                      API LAYER (Next.js Route Handlers)                      │
│                                                                              │
│  POST /api/push/subscribe          (save subscription)                       │
│  DELETE /api/push/subscribe        (remove subscription)                     │
│  GET  /api/push/preferences        (get per-category settings)               │
│  PUT  /api/push/preferences        (update per-category settings)            │
│  POST /api/push/send               (admin: manual broadcast)                 │
│  POST /api/push/send-single        (internal: send to one user)             │
└──────────────────────────────┬───────────────────────────────────────────────┘
                               │
┌──────────────────────────────▼───────────────────────────────────────────────┐
│                             SUPABASE                                         │
│                                                                              │
│  ┌─────────────────────┐  ┌───────────────────────────┐                     │
│  │ push_subscriptions  │  │ notification_preferences  │                     │
│  └─────────────────────┘  └───────────────────────────┘                     │
│  ┌─────────────────────┐  ┌───────────────────────────┐                     │
│  │ notification_log    │  │ notification_queue        │                     │
│  └─────────────────────┘  └───────────────────────────┘                     │
│                                                                              │
│  Supabase Edge Functions (Deno):                                             │
│  ├── fn_send_push_notification()   (called per-notification)                │
│  ├── fn_trigger_price_drop()       (triggered by product price update)      │
│  └── fn_trigger_restock()         (triggered by stock update)               │
│                                                                              │
│  Supabase Cron (pg_cron):                                                    │
│  ├── Every 6h: process notification_queue                                   │
│  └── Daily 9am: send wishlist sale notifications                            │
└──────────────────────────────────────────────────────────────────────────────┘
                               │
                    Web Push Protocol (RFC 8030)
                    VAPID authentication (RFC 8292)
                               │
                    ┌──────────▼──────────┐
                    │  Browser Push       │
                    │  Services           │
                    │  (FCM/GCM, APNS,   │
                    │   Mozilla, Edge)    │
                    └─────────────────────┘
```

---

## Database Schema

```sql
-- ── push_subscriptions ─────────────────────────────────────────────────────────
-- One row per browser/device. A user can have multiple (desktop Chrome, mobile Chrome, etc.)
CREATE TABLE push_subscriptions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id        TEXT,                       -- for anonymous subscribers
  endpoint          TEXT NOT NULL UNIQUE,       -- push service URL (the subscription endpoint)
  p256dh_key        TEXT NOT NULL,              -- encryption key
  auth_secret       TEXT NOT NULL,              -- auth secret
  user_agent        TEXT,                       -- browser identification
  device_type       TEXT CHECK (device_type IN ('desktop', 'mobile', 'tablet')),
  platform          TEXT,                       -- 'chrome', 'firefox', 'safari', 'edge'
  is_ios            BOOLEAN NOT NULL DEFAULT false,
  is_active         BOOLEAN NOT NULL DEFAULT true,
  last_used_at      TIMESTAMPTZ,
  last_error_at     TIMESTAMPTZ,
  last_error_code   INTEGER,                   -- HTTP status from push service
  error_count       INTEGER NOT NULL DEFAULT 0,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_push_subs_user_id ON push_subscriptions(user_id);
CREATE INDEX idx_push_subs_active ON push_subscriptions(is_active) WHERE is_active = true;
CREATE INDEX idx_push_subs_endpoint ON push_subscriptions(endpoint);

-- ── notification_preferences ───────────────────────────────────────────────────
-- Per-category opt-in/out per user. Default: all true.
CREATE TABLE notification_preferences (
  user_id                 UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  price_drop              BOOLEAN NOT NULL DEFAULT true,
  restock                 BOOLEAN NOT NULL DEFAULT true,
  new_arrivals            BOOLEAN NOT NULL DEFAULT true,
  order_updates           BOOLEAN NOT NULL DEFAULT true,
  wishlist_sale           BOOLEAN NOT NULL DEFAULT true,
  promotions              BOOLEAN NOT NULL DEFAULT false,  -- opt-in only, default false
  global_opt_out          BOOLEAN NOT NULL DEFAULT false,  -- overrides all above
  max_per_day             INTEGER NOT NULL DEFAULT 2,       -- enforced at send time
  quiet_hours_start       INTEGER,                          -- hour 0-23 (NULL = no quiet hours)
  quiet_hours_end         INTEGER,
  updated_at              TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ── notification_log ───────────────────────────────────────────────────────────
-- Immutable record of every notification sent (or attempted).
CREATE TABLE notification_log (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID REFERENCES auth.users(id),
  subscription_id     UUID REFERENCES push_subscriptions(id),
  notification_type   TEXT NOT NULL
                      CHECK (notification_type IN (
                        'price_drop', 'restock', 'new_arrivals',
                        'order_update', 'wishlist_sale', 'promotion', 'test'
                      )),
  title               TEXT NOT NULL,
  body                TEXT NOT NULL,
  deep_link_url       TEXT,
  product_id          TEXT,
  status              TEXT NOT NULL DEFAULT 'sent'
                      CHECK (status IN ('sent', 'delivered', 'clicked', 'dismissed', 'failed')),
  push_service_status INTEGER,             -- HTTP status from push service (201 = success)
  push_service_error  TEXT,
  sent_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  clicked_at          TIMESTAMPTZ,
  dismissed_at        TIMESTAMPTZ
);

CREATE INDEX idx_notif_log_user_id ON notification_log(user_id);
CREATE INDEX idx_notif_log_type ON notification_log(notification_type);
CREATE INDEX idx_notif_log_sent_at ON notification_log(sent_at DESC);
CREATE INDEX idx_notif_log_product_id ON notification_log(product_id) WHERE product_id IS NOT NULL;

-- ── notification_queue ─────────────────────────────────────────────────────────
-- Pending notifications to be processed by cron. Allows batching and deduplication.
CREATE TABLE notification_queue (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES auth.users(id),
  notification_type   TEXT NOT NULL,
  title               TEXT NOT NULL,
  body                TEXT NOT NULL,
  icon_url            TEXT,
  deep_link_url       TEXT NOT NULL,
  product_id          TEXT,
  scheduled_for       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  priority            INTEGER NOT NULL DEFAULT 5,   -- 1=highest, 10=lowest
  status              TEXT NOT NULL DEFAULT 'pending'
                      CHECK (status IN ('pending', 'processing', 'sent', 'failed', 'skipped')),
  idempotency_key     TEXT UNIQUE,
  attempts            INTEGER NOT NULL DEFAULT 0,
  last_attempted_at   TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notif_queue_status ON notification_queue(status, scheduled_for)
  WHERE status = 'pending';
CREATE INDEX idx_notif_queue_user_id ON notification_queue(user_id);
```

### RLS Policies

```sql
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_read_own_subscriptions"
  ON push_subscriptions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "users_manage_own_preferences"
  ON notification_preferences FOR ALL
  USING (auth.uid() = user_id);

CREATE POLICY "users_read_own_log"
  ON notification_log FOR SELECT
  USING (auth.uid() = user_id);

-- push_subscriptions INSERT/DELETE/UPDATE: service_role only (via API routes)
-- notification_queue: service_role only
```

---

## VAPID Key Setup

VAPID (Voluntary Application Server Identification) keys authenticate the push server with browser push services. These are long-lived (do not rotate frequently).

```bash
# Generate VAPID keys once (store securely in Netlify env vars)
npx web-push generate-vapid-keys

# Output:
# Public Key:  BGk7...  (safe to expose to client — NEXT_PUBLIC_VAPID_PUBLIC_KEY)
# Private Key: YZ3...   (keep secret — VAPID_PRIVATE_KEY)
```

```env
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BGk7...
VAPID_PRIVATE_KEY=YZ3...
VAPID_CONTACT_EMAIL=tech@jojewells.com
```

---

## Service Worker Implementation

```typescript
// public/sw.js
// NOTE: This extends the existing @ducanh2912/next-pwa service worker.
// next-pwa generates the base SW; add push handlers via sw registration.

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let data;
  try {
    data = event.data.json();
  } catch {
    data = { title: 'JOJEWELLS', body: event.data.text(), url: '/' };
  }

  const options = {
    body: data.body,
    icon: '/icons/icon-192x192.png',
    badge: '/icons/badge-72x72.png',
    image: data.imageUrl,          // product image for visual notifications
    data: { url: data.url || '/' },
    actions: data.actions ?? [],   // e.g., [{ action: 'buy', title: 'Buy Now' }]
    requireInteraction: data.urgent ?? false,
    tag: data.tag ?? data.notificationType,   // groups notifications by type
    renotify: false,
    silent: false,
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const url = event.notification.data?.url ?? '/';
  const actionUrl = event.action === 'buy'
    ? url
    : event.action === 'dismiss'
    ? null
    : url;

  if (!actionUrl) return;

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      // Focus existing tab if open
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          client.focus();
          client.navigate(actionUrl);
          return;
        }
      }
      // Open new tab
      return clients.openWindow(actionUrl);
    })
  );

  // Log click event back to server
  fetch('/api/push/clicked', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      notificationId: event.notification.data?.notificationId,
      action: event.action || 'click',
    }),
  }).catch(() => {});  // fire and forget
});

self.addEventListener('notificationclose', (event) => {
  fetch('/api/push/dismissed', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      notificationId: event.notification.data?.notificationId,
    }),
  }).catch(() => {});
});
```

---

## API Design

### POST /api/push/subscribe

**Auth:** Optional JWT (anonymous supported via session ID).

**Purpose:** Save a new push subscription after user grants permission.

**Request:**
```typescript
interface SubscribeRequest {
  subscription: {
    endpoint: string;
    keys: {
      p256dh: string;
      auth: string;
    };
  };
  userAgent: string;
  platform: 'chrome' | 'firefox' | 'safari' | 'edge';
  deviceType: 'desktop' | 'mobile' | 'tablet';
  isIos: boolean;
}
```

**Response 201:**
```typescript
interface SubscribeResponse {
  subscriptionId: string;
  message: string;  // "Subscription saved. You'll receive notifications for price drops and restocks."
}
```

**Implementation note:** On upsert (same endpoint, user re-subscribed after revoking), update `is_active = true` and reset `error_count = 0`.

---

### DELETE /api/push/subscribe

**Auth:** Required JWT.

**Request:** `{ endpoint: string }`

**Action:** Set `is_active = false` on the matching subscription (do not delete — retain for analytics).

---

### PUT /api/push/preferences

**Auth:** Required JWT.

**Request:**
```typescript
interface UpdatePreferencesRequest {
  priceDown?: boolean;
  restock?: boolean;
  newArrivals?: boolean;
  orderUpdates?: boolean;
  wishlistSale?: boolean;
  promotions?: boolean;
  globalOptOut?: boolean;
  quietHoursStart?: number | null;   // 0–23
  quietHoursEnd?: number | null;
}
```

**Response 200:** Updated preferences object.

---

### POST /api/push/send (admin-only)

**Auth:** `service_role` JWT.

**Request:**
```typescript
interface AdminBroadcastRequest {
  notificationType: NotificationType;
  title: string;
  body: string;
  iconUrl?: string;
  imageUrl?: string;        // product image URL
  deepLinkUrl: string;      // relative: /product/idol-001
  productId?: string;
  targetUserIds?: string[]; // NULL = all opted-in users
  scheduledFor?: string;    // ISO datetime (future = schedule)
  dryRun?: boolean;         // true = count recipients without sending
}
```

**Response 200:**
```typescript
interface BroadcastResponse {
  recipientCount: number;
  queued: number;
  skipped: number;   // already at daily limit or opted out
  dryRun: boolean;
}
```

---

## Rate Limiting Implementation

**Rule:** Maximum 2 notifications per user per calendar day (IST), across all categories. Exception: `order_updates` do not count toward the limit.

```sql
-- Check if user is at daily limit before sending
CREATE OR REPLACE FUNCTION fn_check_rate_limit(
  p_user_id UUID,
  p_notification_type TEXT
)
RETURNS BOOLEAN    -- TRUE = can send, FALSE = rate limited
LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  v_count INTEGER;
  v_max   INTEGER;
  v_prefs notification_preferences%ROWTYPE;
BEGIN
  -- order_updates bypass rate limit
  IF p_notification_type = 'order_update' THEN
    RETURN true;
  END IF;

  SELECT * INTO v_prefs FROM notification_preferences WHERE user_id = p_user_id;

  -- Check global opt-out and category opt-out
  IF v_prefs.global_opt_out THEN RETURN false; END IF;

  -- Check quiet hours (using IST = UTC+5:30)
  IF v_prefs.quiet_hours_start IS NOT NULL AND v_prefs.quiet_hours_end IS NOT NULL THEN
    DECLARE v_hour INTEGER := EXTRACT(HOUR FROM NOW() AT TIME ZONE 'Asia/Kolkata')::INTEGER;
    BEGIN
      IF v_hour >= v_prefs.quiet_hours_start OR v_hour < v_prefs.quiet_hours_end THEN
        RETURN false;
      END IF;
    END;
  END IF;

  v_max := COALESCE(v_prefs.max_per_day, 2);

  SELECT COUNT(*) INTO v_count
  FROM notification_log
  WHERE user_id = p_user_id
    AND notification_type != 'order_update'
    AND status NOT IN ('failed')
    AND sent_at >= (NOW() AT TIME ZONE 'Asia/Kolkata')::DATE::TIMESTAMPTZ AT TIME ZONE 'Asia/Kolkata';

  RETURN v_count < v_max;
END;
$$;
```

---

## Notification Types & Deep Link Matrix

| Type | Trigger | Deep Link | Title Template | Body Template |
|------|---------|-----------|---------------|---------------|
| `price_drop` | Product price updated downward | `/product/{id}` | "Price dropped on {name}!" | "Now ₹{newPrice} — was ₹{oldPrice}. Get it before it's gone." |
| `restock` | Product stock updated from 0 to >0 | `/product/{id}` | "{name} is back in stock!" | "Grab it now — limited pieces available." |
| `new_arrivals` | New product added to catalogue | `/collections` | "New collection just dropped" | "Shop our latest {category} arrivals — limited pieces." |
| `order_update` | Order status changes (confirmed/dispatched) | `/account/orders/{id}` | "Your order is {status}" | "Order #{ref} — {detail}" |
| `wishlist_sale` | Wishlisted product goes on sale | `/product/{id}` | "Your wishlist item is on sale!" | "{name} — now {discount}% off. Limited time." |
| `promotion` | Admin manual broadcast | configurable | configurable | configurable |

---

## iOS Limitations & Workarounds

### iOS Push Notification Status (as of iOS 16.4+)

iOS 16.4+ on Safari supports Web Push **only for PWAs added to the Home Screen**. This is a hard platform constraint.

| Scenario | Support | Action Required |
|----------|---------|----------------|
| Safari on iOS (browser tab) | No push support | Show "Add to Home Screen" prompt |
| PWA installed to Home Screen (iOS 16.4+) | Full Web Push support | Normal subscription flow |
| Chrome on iOS | No push (iOS forces WebKit for all browsers) | Same as Safari — add to Home Screen |
| Android Chrome | Full support | Normal flow |
| Desktop Chrome/Edge/Firefox | Full support | Normal flow |

### iOS Detection & Prompting

```typescript
// hooks/usePushNotifications.ts

function isIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isInstalledPWA(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches
    || (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
}

// In the subscription flow:
const iosNotInstalled = isIOS() && !isInstalledPWA();

if (iosNotInstalled) {
  // Show IOSInstallPrompt component instead of native permission dialog
  setShowIOSPrompt(true);
  return;
}
```

### IOSInstallPrompt Component

```
┌─────────────────────────────────────────┐
│  Get notified about price drops!        │
│                                         │
│  To enable notifications on iPhone:     │
│                                         │
│  1. Tap the Share button  ↑             │
│  2. Scroll down and tap                 │
│     "Add to Home Screen"                │
│  3. Open JOJEWELLS from your            │
│     Home Screen                         │
│  4. You'll be asked to allow            │
│     notifications                       │
│                                         │
│  [Got it]          [Not Now]            │
└─────────────────────────────────────────┘
```

This prompt is shown only on iOS and only when `display-mode !== standalone`. After install, the app detects PWA mode and shows the standard subscription flow.

---

## Component Architecture

```typescript
// ── usePushNotifications Hook ─────────────────────────────────────────────────
// hooks/usePushNotifications.ts
interface UsePushNotificationsReturn {
  isSupported: boolean;                    // browser supports Push API
  isIOS: boolean;
  isIOSInstalled: boolean;                 // only true if PWA on iOS home screen
  permissionState: 'default' | 'granted' | 'denied';
  isSubscribed: boolean;
  isLoading: boolean;
  subscribe: () => Promise<void>;
  unsubscribe: () => Promise<void>;
  preferences: NotificationPreferences | null;
  updatePreferences: (prefs: Partial<NotificationPreferences>) => Promise<void>;
}

// ── NotificationOptInBanner ───────────────────────────────────────────────────
// components/notifications/NotificationOptInBanner.tsx
// Shown after 3rd product view OR after purchase — non-intrusive bottom sheet
interface NotificationOptInBannerProps {
  trigger: 'post_purchase' | 'product_view_3' | 'wishlist_add';
  productName?: string;    // "Get notified if [productName] drops in price"
  onAccept: () => void;
  onDecline: () => void;
}

// ── IOSInstallPrompt ──────────────────────────────────────────────────────────
// components/notifications/IOSInstallPrompt.tsx
interface IOSInstallPromptProps {
  onDismiss: () => void;
}

// ── NotificationPreferencesPanel ─────────────────────────────────────────────
// components/notifications/NotificationPreferencesPanel.tsx
// At /account/notifications
interface NotificationPreferencesPanelProps {
  userId: string;
}
// Renders toggle switches for each category + global opt-out + quiet hours

// ── AdminNotificationComposer ─────────────────────────────────────────────────
// components/notifications/AdminNotificationComposer.tsx
// Admin-only at /admin/notifications — compose + preview + send broadcast
interface AdminNotificationComposerProps {
  onSend: (request: AdminBroadcastRequest) => Promise<BroadcastResponse>;
}
// Includes: title input, body textarea, type selector, product picker,
// deep link builder, dry run toggle, recipient count preview

// ── NotificationHistoryWidget ─────────────────────────────────────────────────
// components/notifications/NotificationHistoryWidget.tsx
// Shown in /account/notifications — last 10 notifications received
interface NotificationHistoryWidgetProps {
  userId: string;
}
```

---

## Backend Trigger System

### Price Drop Trigger

```typescript
// Called when admin updates a product price in the products.json or future products table
// app/api/admin/products/[id]/route.ts (PATCH)

async function triggerPriceDropNotifications(
  productId: string,
  oldPrice: number,
  newPrice: number,
  productName: string,
  imageUrl: string
): Promise<void> {
  const discountPercent = Math.round((oldPrice - newPrice) / oldPrice * 100);

  // Only trigger if drop >= 10%
  if (discountPercent < 10) return;

  // Find all users who viewed this product in last 30 days
  // AND have price_drop notifications enabled
  const { data: targetUsers } = await supabase
    .from('behaviour_events')
    .select('user_id')
    .eq('product_id', productId)
    .eq('event_type', 'product_view')
    .gte('occurred_at', new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString())
    .not('user_id', 'is', null);

  // Queue notifications (not immediate send — processed by cron for rate limiting)
  const uniqueUserIds = [...new Set(targetUsers?.map(r => r.user_id) ?? [])];

  for (const userId of uniqueUserIds) {
    await supabase.from('notification_queue').insert({
      user_id: userId,
      notification_type: 'price_drop',
      title: `Price dropped on ${productName}!`,
      body: `Now ₹${newPrice.toLocaleString('en-IN')} — was ₹${oldPrice.toLocaleString('en-IN')}. Grab it now.`,
      icon_url: imageUrl,
      deep_link_url: `/product/${productId}`,
      product_id: productId,
      priority: 2,
      idempotency_key: `price_drop_${productId}_${Date.now()}`,
    });
  }
}
```

### Restock Trigger

Identical pattern: triggered when product stock transitions from 0 → available. Target users: those with `wishlist_add` events for that product AND `restock` preference enabled.

### Cron: Process Notification Queue

```sql
-- SELECT cron.schedule('0 */6 * * *', 'SELECT fn_process_notification_queue()');
CREATE OR REPLACE FUNCTION fn_process_notification_queue()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT nq.*
    FROM notification_queue nq
    WHERE nq.status = 'pending'
      AND nq.scheduled_for <= NOW()
      AND nq.attempts < 3
    ORDER BY nq.priority, nq.scheduled_for
    LIMIT 100   -- process max 100 per run
  LOOP
    UPDATE notification_queue SET status = 'processing', attempts = attempts + 1,
      last_attempted_at = NOW()
    WHERE id = rec.id;

    -- Rate limit check
    IF NOT fn_check_rate_limit(rec.user_id, rec.notification_type) THEN
      UPDATE notification_queue SET status = 'skipped' WHERE id = rec.id;
      CONTINUE;
    END IF;

    -- Delegate actual HTTP send to Edge Function (cannot do HTTP from plpgsql)
    PERFORM net.http_post(
      url := current_setting('app.edge_function_url') || '/send-push',
      body := json_build_object(
        'queueId', rec.id,
        'userId', rec.user_id,
        'title', rec.title,
        'body', rec.body,
        'deepLinkUrl', rec.deep_link_url,
        'notificationType', rec.notification_type
      )::text,
      headers := json_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.service_role_key')
      )::text
    );
  END LOOP;
END;
$$;
```

### Supabase Edge Function: send-push

```typescript
// supabase/functions/send-push/index.ts
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import webPush from 'npm:web-push';

webPush.setVapidDetails(
  `mailto:${Deno.env.get('VAPID_CONTACT_EMAIL')}`,
  Deno.env.get('VAPID_PUBLIC_KEY')!,
  Deno.env.get('VAPID_PRIVATE_KEY')!
);

serve(async (req) => {
  const { userId, title, body, deepLinkUrl, notificationType, queueId } = await req.json();

  // Get all active subscriptions for user
  const { data: subscriptions } = await supabase
    .from('push_subscriptions')
    .select('*')
    .eq('user_id', userId)
    .eq('is_active', true);

  const results = [];

  for (const sub of subscriptions ?? []) {
    const pushSubscription = {
      endpoint: sub.endpoint,
      keys: { p256dh: sub.p256dh_key, auth: sub.auth_secret },
    };

    try {
      await webPush.sendNotification(pushSubscription, JSON.stringify({
        title,
        body,
        url: deepLinkUrl,
        notificationType,
        notificationId: sub.id,
        tag: notificationType,
      }));

      await supabase.from('notification_log').insert({
        user_id: userId,
        subscription_id: sub.id,
        notification_type: notificationType,
        title, body,
        deep_link_url: deepLinkUrl,
        status: 'sent',
        push_service_status: 201,
      });

      results.push({ subscriptionId: sub.id, success: true });

    } catch (error: unknown) {
      const status = (error as { statusCode?: number }).statusCode;

      // 401 or 410 = subscription expired/invalid — deactivate
      if (status === 401 || status === 410) {
        await supabase.from('push_subscriptions')
          .update({ is_active: false, last_error_code: status, last_error_at: new Date().toISOString() })
          .eq('id', sub.id);
      } else {
        await supabase.from('push_subscriptions')
          .update({ error_count: sub.error_count + 1, last_error_code: status, last_error_at: new Date().toISOString() })
          .eq('id', sub.id);
      }

      await supabase.from('notification_log').insert({
        user_id: userId,
        subscription_id: sub.id,
        notification_type: notificationType,
        title, body,
        status: 'failed',
        push_service_status: status,
        push_service_error: (error as Error).message,
      });

      results.push({ subscriptionId: sub.id, success: false, status });
    }
  }

  // Mark queue item as sent
  if (queueId) {
    const allSuccess = results.every(r => r.success);
    await supabase.from('notification_queue')
      .update({ status: allSuccess ? 'sent' : 'failed' })
      .eq('id', queueId);
  }

  return new Response(JSON.stringify({ results }), {
    headers: { 'Content-Type': 'application/json' },
  });
});
```

---

## Implementation Phases

### Phase 1 — Core Push + Basic Notifications (3 weeks)

- [ ] Generate and store VAPID keys in Netlify env
- [ ] Extend existing `public/sw.js` (next-pwa) with push event handlers
- [ ] `POST /api/push/subscribe` route
- [ ] `DELETE /api/push/subscribe` route
- [ ] `usePushNotifications` hook
- [ ] `NotificationOptInBanner` (shown post-purchase and after 3rd product view)
- [ ] `IOSInstallPrompt` component
- [ ] Supabase `push_subscriptions` + `notification_log` tables
- [ ] Supabase Edge Function: `send-push`
- [ ] `POST /api/push/send-single` (for order update notifications)
- [ ] Order update notification triggered from payment webhook
- [ ] `notification_preferences` table + `PUT /api/push/preferences` route
- [ ] `NotificationPreferencesPanel` at `/account/notifications`

### Phase 2 — Automated Triggers + Rate Limiting (2 weeks)

- [ ] `notification_queue` table
- [ ] `fn_process_notification_queue` cron function (every 6h)
- [ ] `fn_check_rate_limit` function
- [ ] Price drop trigger from product update API
- [ ] Restock trigger from stock update API
- [ ] Wishlist sale notifications (daily 9am cron)
- [ ] Quiet hours support in rate limit check
- [ ] Auto-deactivate expired subscriptions (401/410 handling)
- [ ] `NotificationHistoryWidget` in account page

### Phase 3 — Admin Broadcast + Analytics (1 week)

- [ ] `AdminNotificationComposer` component
- [ ] `POST /api/push/send` admin broadcast route with dry-run
- [ ] Notification click-through analytics (click rate by type, day, variant)
- [ ] Admin dashboard: subscription count, CTR, daily send volume
- [ ] A/B test notification copy (variant A vs B title/body)
- [ ] New arrivals weekly digest (Mondays 10am IST)

---

## Definition of Done

| # | Criterion | Measurement |
|---|-----------|-------------|
| 1 | Push notification delivered within 5 seconds of trigger | Measure send-to-delivery time via notification_log timestamps |
| 2 | Rate limit of 2 notifications/user/day enforced correctly | Send 3 notifications to test user — only 2 succeed |
| 3 | Expired subscriptions auto-removed within 6 hours | Simulate 410 response from push service — verify is_active=false |
| 4 | iOS prompt shows only on non-installed iOS browsers | Test on iPhone Safari (browser tab) → prompt shown; on installed PWA → standard flow |
| 5 | Opt-out stops all future notifications within 60 seconds | Set global_opt_out → trigger price drop → verify no notification sent |
| 6 | Deep link opens correct product page | Click test notification → verify correct URL opened |
| 7 | Service worker handles push event without opening notification if `requireInteraction = false` | Automated push in background → notification appears in OS notification center |
| 8 | Admin dry-run returns accurate recipient count without sending | Broadcast with dryRun=true → verify no entries in notification_log |

---

## Risk Register

| Risk | Likelihood | Impact | Mitigation |
|------|------------|--------|------------|
| iOS push fails silently (not installed) | High | Medium | Clear iOS install prompt with step-by-step instructions |
| Push notification permission denied by user | High | Low | Cannot re-prompt after denial; show fallback WhatsApp channel |
| VAPID key rotation breaks all subscriptions | Low | Critical | Key rotation invalidates all push subscriptions — must re-subscribe all users; never rotate without migration plan |
| Edge Function cold start causes slow sends | Medium | Medium | Keep Edge Function warm with scheduled ping; or migrate to Netlify Background Function |
| Notification spam drives opt-out | High | High | Enforce 2/day limit rigorously; personalise content; make opt-out 1-click |
| Push service rate limit (FCM quota) | Low | Medium | For < 10,000 subscribers, FCM free tier is sufficient |
| GDPR/DPDP: notifications without explicit consent | High | High | Consent required before first subscription; opt-in banner, not opt-out |
| Safari notification dismissed without reading | High | Low | Use `requireInteraction: true` only for order updates |

---

## Estimated Effort

| Phase | Backend | Frontend | Ops | Total |
|-------|---------|----------|-----|-------|
| Phase 1 Core | 5 days | 5 days | 2 days | **12 days** |
| Phase 2 Automated Triggers | 5 days | 3 days | 1 day | **9 days** |
| Phase 3 Admin + Analytics | 2 days | 4 days | 1 day | **7 days** |
| **Total** | **12 days** | **12 days** | **4 days** | **28 days** |
