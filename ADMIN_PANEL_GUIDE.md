# Building the Jewelles Admin Panel
## A Comprehensive Architecture & Implementation Guide

> **Project context:** Next.js 16 + React 19, Supabase free tier (`ikdyvwitgwifrgrdndca`), MUI + Tailwind CSS, `@supabase/supabase-js` already wired, `getServiceClient()` pattern already established in `lib/supabase.ts`. Products currently live in a static JSON file (`app/utils/products.json`). This guide migrates products to Supabase and adds a full admin panel, Razorpay payment integration, and order tracking — all without touching the existing storefront code.

---

## Table of Contents

1. [Executive Summary & Recommendation](#1-executive-summary--recommendation)
2. [Architecture Decision Record](#2-architecture-decision-record)
3. [Supabase Free Tier Analysis](#3-supabase-free-tier-analysis)
4. [Database Schema Design](#4-database-schema-design)
5. [Image URL Management](#5-image-url-management)
6. [Admin Panel Implementation Guide](#6-admin-panel-implementation-guide)
7. [Razorpay Payment Integration](#7-razorpay-payment-integration)
8. [Order Management & Tracking](#8-order-management--tracking)
9. [Security Architecture](#9-security-architecture)
10. [Performance Optimization for Free Tier](#10-performance-optimization-for-free-tier)
11. [Deployment Checklist](#11-deployment-checklist)

---

## 1. Executive Summary & Recommendation

### The Core Problem

Jewelles currently stores all product data in a static JSON file (`app/utils/products.json`). Adding a product means opening a code editor, editing JSON, committing, and redeploying. This is untenable for a small jewelry business owner who needs to add new designs, update prices, and run limited-time offers without a developer's help.

### The Recommended Approach: Custom Admin Panel with `(admin)` Route Group

After evaluating every viable option — Refine.dev, AdminJS, Payload CMS, Directus, and a custom build — **the right choice for Jewelles is a custom admin panel built inside the existing Next.js project using a route group**, styled with your existing MUI + Tailwind stack.

Here is why every alternative loses:

| Option | Why It Fails for Jewelles |
|---|---|
| **Refine.dev** | Excellent framework but adds ~200 KB to the bundle, requires a separate app setup, and the AI-generation feature is overkill for a 3-table schema. Better for teams building complex ERPs. |
| **AdminJS** | Requires Express or Fastify as a separate server. Does not work natively with Next.js App Router. Dead weight. |
| **Payload CMS** | Best-in-class for teams starting fresh. But it takes over your entire Next.js project structure and database. Migrating an existing project to Payload is a major rewrite. |
| **Directus / Pocketbase** | Separate service to host, separate deployment, additional cost, more attack surface. |
| **Custom (recommended)** | Lives inside `app/(admin)/`, uses your existing Supabase client, MUI, and Tailwind. Zero new frameworks. Buildable in 2–3 days. Total control. |

### What You Will Build

```
/admin                 — dashboard overview (product count, order stats, revenue)
/admin/products        — product list with search, filter, sort
/admin/products/new    — create product with image URL inputs
/admin/products/[id]   — edit product
/admin/orders          — order list with status filter
/admin/orders/[id]     — order detail with timeline
/admin/reviews         — review moderation
/admin/login           — simple email+password login via Supabase Auth
```

Total estimated build time: **2–3 focused days**. Total new dependencies: **2** (`razorpay` server SDK, `@supabase/ssr` for server-side auth).

---

## 2. Architecture Decision Record

### 2.1 Framework: Custom Route Group

The `(admin)` route group in Next.js App Router is a parenthesized directory that creates a separate layout without affecting URLs. Your admin panel lives at `/admin/*` with its own `layout.tsx` that includes the sidebar, auth check, and admin-specific styling — completely isolated from the customer-facing storefront.

```
app/
  (admin)/
    layout.tsx           ← Admin shell: sidebar + auth guard
    login/
      page.tsx
    products/
      page.tsx
      new/page.tsx
      [id]/page.tsx
    orders/
      page.tsx
      [id]/page.tsx
    reviews/
      page.tsx
  (store)/               ← Your existing storefront (optional grouping)
    page.tsx             ← was app/page.tsx
```

### 2.2 Authentication: Supabase Auth + Middleware

Use Supabase Auth (which is already configured in your project) with a single admin user. The admin user is just a normal Supabase Auth user — but you protect all `/admin/*` routes in `middleware.ts` by checking that the authenticated user's email matches `ADMIN_EMAIL` from environment variables.

This is the simplest possible auth pattern that is also genuinely secure. No extra packages, no JWT parsing, no separate auth service.

### 2.3 Data Access: Service Role Client for Writes, Anon Client for Reads

Your `lib/supabase.ts` already has `getServiceClient()`. The admin panel uses this pattern:

- **Read operations** (listing products, orders): use the `supabase` anon client if RLS permits, or service client for admin-only data.
- **Write operations** (insert/update/delete products, update order status): always use `getServiceClient()` inside Server Actions — never on the client.

### 2.4 State Management: Server Actions + React `useOptimistic`

The admin panel uses Next.js Server Actions for all mutations. No `useState` + `fetch` + loading state boilerplate. A Server Action is a server-side function called directly from a form or client component. It handles the database write and triggers a `revalidatePath` to refresh the data. This is the cleanest possible pattern for an admin CRUD interface.

### 2.5 Image Storage: URL References (Zero Storage Cost)

Product images are stored as **plain URL strings** in the `images text[]` column — no Supabase Storage bucket required. The admin pastes external image URLs (Google Drive direct links, Cloudinary free tier, Imgur, any CDN). This eliminates storage cost entirely and keeps the admin interface simple: no file picker, no upload progress, no bucket configuration.

---

## 3. Supabase Free Tier Analysis

Understanding the exact limits prevents surprises in production.

### 3.1 Hard Limits (Free Tier, as of 2026)

| Resource | Free Tier Limit | Jewelles Impact |
|---|---|---|
| Database storage | 500 MB | ~100 products + orders = 5–10 MB. Safe. |
| Database egress | 5 GB/month | Fine unless you have thousands of visitors fetching unbuffered product lists. |
| Monthly active users (Auth) | 50,000 | You have 1 admin user + customers. Irrelevant. |
| Edge Function invocations | 500,000/month | If you use Edge Functions for webhooks. Fine. |
| Max DB connections | ~60 (free nano compute) | Next.js uses PostgREST (HTTP), not direct connections. No issue. |
| Projects | 2 active | You have 1 project. Fine. |

### 3.2 The Project Pause Problem (Critical)

Free tier projects are **paused after 7 days of inactivity**. A paused project means your store is down — product fetches return errors, reviews cannot load, the try-on feature breaks.

**Solution: GitHub Actions keep-alive ping**

Create `.github/workflows/supabase-keepalive.yml`:

```yaml
name: Supabase Keep-Alive
on:
  schedule:
    # Runs every 4 days at 08:00 UTC (twice the safe window)
    - cron: '0 8 */4 * *'
  workflow_dispatch:

jobs:
  ping:
    runs-on: ubuntu-latest
    steps:
      - name: Ping Supabase Auth Health
        run: |
          curl -sf \
            "https://ikdyvwitgwifrgrdndca.supabase.co/auth/v1/health" \
            -H "apikey: ${{ secrets.SUPABASE_ANON_KEY }}" \
            || echo "Ping failed — project may need manual restart"
```

Add `SUPABASE_ANON_KEY` as a GitHub Actions secret. This workflow uses approximately 1 minute of your 2,000 free GitHub Actions minutes per month.

### 3.3 Free Tier vs Pro: When to Upgrade

Upgrade to Supabase Pro ($25/month) when **any one** of these is true:
- Monthly orders exceed 500 (you need reliable uptime, no pausing)
- You launch marketing campaigns that spike traffic
- Database storage exceeds 400 MB (very unlikely at this scale)

Until then, the free tier is entirely sufficient.

### 3.4 Connection Pooling Note

You are using `@supabase/supabase-js`, which communicates through PostgREST (an HTTP API), not direct PostgreSQL connections. This means you are **not** subject to the 60-connection limit. The connection pooling concern only applies to Prisma, Drizzle ORM, or raw `pg` clients making TCP connections directly. Your existing setup is already optimal.

---

## 4. Database Schema Design

### 4.1 Products Table

This is the core migration: moving products from `products.json` to Supabase. The schema is designed to match the existing `Product` interface in `hooks/useRecommendations.ts` (`id`, `name`, `subtitle`, `category`, `price`, `oldPrice`, `images`, `description`), plus admin-useful fields.

```sql
-- Run in Supabase SQL Editor

create table if not exists public.products (
  id              text primary key,          -- matches existing product IDs like 'jhumka-001'
  name            text        not null,
  subtitle        text        not null default '',
  description     text        not null default '',
  category        text        not null,      -- 'earrings', 'necklaces', 'rings', etc.
  metal           text,                      -- 'gold', 'silver', 'rose-gold'
  price           numeric(10,2) not null,
  old_price       numeric(10,2),             -- null = no discount
  images          text[]      not null default '{}',  -- array of public storage URLs
  tags            text[]      not null default '{}',  -- searchable tags
  in_stock        boolean     not null default true,
  is_featured     boolean     not null default false,
  sort_order      integer     not null default 0,     -- lower = shown first
  weight_grams    numeric(8,2),              -- physical weight of the piece
  sku             text unique,               -- optional internal stock code
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Auto-update updated_at on any row change
create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger products_updated_at
  before update on public.products
  for each row execute procedure set_updated_at();

-- Indexes for common query patterns
create index idx_products_category on public.products(category);
create index idx_products_is_featured on public.products(is_featured) where is_featured = true;
create index idx_products_in_stock on public.products(in_stock) where in_stock = true;
create index idx_products_sort on public.products(sort_order, created_at desc);

-- RLS: anyone can read active products, only service role can write
alter table public.products enable row level security;

create policy "Products are publicly readable"
  on public.products for select
  using (true);

-- No insert/update/delete policies for anon — admin uses service_role key via Server Actions
```

### 4.2 Orders Table

```sql
create table if not exists public.orders (
  id                  uuid primary key default gen_random_uuid(),
  
  -- Customer info
  customer_name       text        not null,
  customer_email      text        not null,
  customer_phone      text,
  
  -- Shipping address
  shipping_address    jsonb       not null default '{}',
  -- Shape: { line1, line2, city, state, pincode, country }
  
  -- Order contents
  items               jsonb       not null default '[]',
  -- Shape: [{ product_id, name, price, quantity, image_url }]
  
  -- Financials (all in INR paise for Razorpay compatibility — divide by 100 for display)
  subtotal_paise      bigint      not null,
  discount_paise      bigint      not null default 0,
  shipping_paise      bigint      not null default 0,
  total_paise         bigint      not null,
  
  -- Razorpay integration
  razorpay_order_id   text unique,           -- set when order is created in Razorpay
  razorpay_payment_id text,                  -- set by webhook on payment.captured
  razorpay_signature  text,                  -- stored for audit trail
  
  -- Order lifecycle status
  -- pending → awaiting_payment → paid → processing → shipped → delivered → cancelled / refunded
  status              text        not null default 'pending',
  payment_status      text        not null default 'unpaid',  -- unpaid / paid / refunded / failed
  
  -- Tracking
  tracking_number     text,
  courier_name        text,
  estimated_delivery  date,
  
  -- Admin notes
  internal_notes      text,
  
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create trigger orders_updated_at
  before update on public.orders
  for each row execute procedure set_updated_at();

-- Indexes
create index idx_orders_status on public.orders(status);
create index idx_orders_payment_status on public.orders(payment_status);
create index idx_orders_razorpay_order_id on public.orders(razorpay_order_id);
create index idx_orders_customer_email on public.orders(customer_email);
create index idx_orders_created_at on public.orders(created_at desc);

-- RLS: only service role can see orders (admin uses service client)
alter table public.orders enable row level security;

-- No public policies — all order access goes through service_role in Server Actions
-- Customers will get their own order lookup via email + order_id (no auth needed for tracking)
create policy "Orders accessible by service role only"
  on public.orders for all
  using (false);  -- blocks anon/authenticated, service_role always bypasses RLS
```

### 4.3 Order Status Log (Audit Trail)

```sql
create table if not exists public.order_status_log (
  id          uuid primary key default gen_random_uuid(),
  order_id    uuid not null references public.orders(id) on delete cascade,
  old_status  text,
  new_status  text not null,
  changed_by  text not null default 'system',  -- 'system', 'webhook', 'admin'
  note        text,
  created_at  timestamptz not null default now()
);

create index idx_order_status_log_order_id on public.order_status_log(order_id);

alter table public.order_status_log enable row level security;
create policy "Status log accessible by service role only"
  on public.order_status_log for all using (false);
```

### 4.4 Extend Existing Tables

Your `reviews` table already exists. Add one column to enable admin moderation:

```sql
alter table public.reviews
  add column if not exists is_approved boolean not null default true,
  add column if not exists is_flagged   boolean not null default false;

create index idx_reviews_is_flagged on public.reviews(is_flagged) where is_flagged = true;
```

The `tryon_assets` table is already well-designed in `lib/supabase.ts` — no changes needed.

---

## 5. Image URL Management

No file uploads, no storage buckets, no signed URLs. The admin pastes image URLs — from any external source — directly into the product form. The `images text[]` column stores them as-is. This is the simplest possible approach and costs nothing.

### 5.1 Where to Host Images (Free Options)

| Host | Free Limit | Direct URL? | Best For |
|---|---|---|---|
| **Cloudinary** | 25 GB storage, 25 GB bandwidth/month | Yes | Best overall — auto-optimises, WebP conversion, resize via URL params |
| **ImgBB** | Unlimited | Yes | Quick uploads, no account needed |
| **Google Drive** | 15 GB | Yes (with conversion) | If admin already uses Drive |
| **GitHub repo** | 1 GB (LFS) | Yes (raw.githubusercontent.com) | Developers comfortable with git |
| **Imgur** | Unlimited | Yes | Casual use |

**Recommendation: Cloudinary free tier.** Upload once via their dashboard or drag-and-drop uploader, copy the URL. Cloudinary gives you a transformation URL for free: append `w_400,h_400,c_fill` to get a resized thumbnail — no code needed.

### 5.2 `ImageUrlInput` Component

```typescript
// app/(admin)/products/_components/ImageUrlInput.tsx
'use client';

import { useState } from 'react';

interface ImageUrlInputProps {
  value: string[];
  onChange: (urls: string[]) => void;
}

export function ImageUrlInput({ value, onChange }: ImageUrlInputProps) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  function isValidUrl(str: string) {
    try { new URL(str); return true; } catch { return false; }
  }

  function addUrl() {
    const url = draft.trim();
    if (!url) return;
    if (!isValidUrl(url)) { setError('Enter a valid URL (must start with https://)'); return; }
    if (value.includes(url)) { setError('URL already added'); return; }
    onChange([...value, url]);
    setDraft('');
    setError('');
  }

  function removeUrl(url: string) {
    onChange(value.filter(u => u !== url));
  }

  function moveUp(index: number) {
    if (index === 0) return;
    const next = [...value];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    onChange(next);
  }

  return (
    <div className="space-y-3">
      {/* Preview grid */}
      {value.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {value.map((url, i) => (
            <div key={url} className="relative group aspect-square rounded border overflow-hidden bg-gray-50">
              <img
                src={url}
                alt={`Product image ${i + 1}`}
                className="w-full h-full object-cover"
                onError={e => { (e.target as HTMLImageElement).src = '/placeholder.png'; }}
              />
              {/* First image = primary */}
              {i === 0 && (
                <span className="absolute top-1 left-1 bg-amber-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded">
                  PRIMARY
                </span>
              )}
              <div className="absolute top-1 right-1 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                {i > 0 && (
                  <button
                    type="button"
                    onClick={() => moveUp(i)}
                    className="bg-white border rounded w-5 h-5 text-xs flex items-center justify-center shadow"
                    title="Make primary"
                  >↑</button>
                )}
                <button
                  type="button"
                  onClick={() => removeUrl(url)}
                  className="bg-red-600 text-white rounded w-5 h-5 text-xs flex items-center justify-center shadow"
                >×</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* URL input */}
      <div className="flex gap-2">
        <input
          type="url"
          value={draft}
          onChange={e => { setDraft(e.target.value); setError(''); }}
          onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addUrl(); } }}
          placeholder="https://res.cloudinary.com/your-cloud/image/upload/..."
          className="flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400"
        />
        <button
          type="button"
          onClick={addUrl}
          className="px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600 transition-colors"
        >
          Add
        </button>
      </div>

      {error && <p className="text-red-500 text-xs">{error}</p>}
      <p className="text-gray-400 text-xs">
        First image is used as the primary thumbnail. Hover an image to reorder or remove.
      </p>
    </div>
  );
}
```

### 5.3 Using It in the Product Form

```typescript
// In app/(admin)/products/_components/ProductForm.tsx
import { ImageUrlInput } from './ImageUrlInput';

// Inside the form:
<div>
  <label className="block text-sm font-medium text-gray-700 mb-1">
    Product Images
  </label>
  <ImageUrlInput
    value={formData.images}
    onChange={urls => setFormData(prev => ({ ...prev, images: urls }))}
  />
</div>

// The images array is submitted as JSON in the form action:
<input type="hidden" name="images" value={JSON.stringify(formData.images)} />
```

### 5.4 Reading Images in Server Actions

```typescript
// In createProduct / updateProduct Server Actions:
const images = JSON.parse(formData.get('images') as string ?? '[]') as string[];
// Validate: filter out anything that isn't a URL
const safeImages = images.filter(url => {
  try { new URL(url); return true; } catch { return false; }
});
```

### 5.5 Next.js Remote Patterns (if using `<Image />`)

If you use `next/image` to display product images, add the hostnames you use to `next.config.ts`:

```typescript
// next.config.ts
const nextConfig = {
  images: {
    remotePatterns: [
      { protocol: 'https', hostname: 'res.cloudinary.com' },
      { protocol: 'https', hostname: 'i.ibb.co' },
      { protocol: 'https', hostname: 'i.imgur.com' },
      // add others as needed
    ],
  },
};
```

Regular `<img>` tags have no restrictions — use those for admin-side previews.

---

## 6. Admin Panel Implementation Guide

### 6.1 Install Dependencies

```bash
npm install razorpay @supabase/ssr
```

- `razorpay`: Official Node.js SDK for creating orders and verifying webhooks
- `@supabase/ssr`: Official Supabase package for server-side auth in Next.js (cookies-based session)

### 6.2 Environment Variables

Add to `.env.local`:

```bash
# Existing
NEXT_PUBLIC_SUPABASE_URL=https://ikdyvwitgwifrgrdndca.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key_here

# New: Admin access
ADMIN_EMAIL=your-admin@email.com        # Only this email can access /admin/*

# New: Razorpay
RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxx  # Use rzp_live_ in production
RAZORPAY_KEY_SECRET=your_secret_here
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxxxxx  # Public — used in checkout script
RAZORPAY_WEBHOOK_SECRET=your_webhook_secret_here    # Set in Razorpay Dashboard → Webhooks
```

### 6.3 Supabase SSR Client Utilities

```typescript
// lib/supabase-server.ts
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createSupabaseServerClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {} // Server Components cannot set cookies — ignore
        },
      },
    }
  );
}
```

### 6.4 Admin Auth Guard

```typescript
// lib/admin-auth.ts
import { createSupabaseServerClient } from './supabase-server';
import { redirect } from 'next/navigation';

export async function requireAdmin(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user || user.email !== process.env.ADMIN_EMAIL) {
    redirect('/admin/login');
  }
}
```

### 6.5 Middleware: Protect All Admin Routes

```typescript
// middleware.ts (at project root)
import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only apply to /admin routes (except /admin/login)
  if (!pathname.startsWith('/admin') || pathname === '/admin/login') {
    return NextResponse.next();
  }

  const response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return request.cookies.getAll(); },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  if (!user || user.email !== process.env.ADMIN_EMAIL) {
    return NextResponse.redirect(new URL('/admin/login', request.url));
  }

  return response;
}

export const config = {
  matcher: ['/admin/:path*'],
};
```

### 6.6 Admin Layout

```typescript
// app/(admin)/layout.tsx
import { requireAdmin } from '@/lib/admin-auth';
import AdminSidebar from './_components/AdminSidebar';

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();  // Double-check at layout level (middleware is not enough alone)

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <AdminSidebar />
      <main className="flex-1 p-8 overflow-auto">
        {children}
      </main>
    </div>
  );
}
```

### 6.7 Admin Sidebar Component

```typescript
// app/(admin)/_components/AdminSidebar.tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const nav = [
  { href: '/admin', label: 'Dashboard', icon: '📊' },
  { href: '/admin/products', label: 'Products', icon: '💍' },
  { href: '/admin/orders', label: 'Orders', icon: '📦' },
  { href: '/admin/reviews', label: 'Reviews', icon: '⭐' },
];

export default function AdminSidebar() {
  const path = usePathname();

  return (
    <aside className="w-60 bg-white border-r border-gray-200 min-h-screen flex flex-col">
      <div className="p-6 border-b">
        <h1 className="font-heading text-xl font-bold text-amber-700">Jewelles</h1>
        <p className="text-xs text-gray-400 mt-1">Admin Panel</p>
      </div>

      <nav className="flex-1 p-4 space-y-1">
        {nav.map(item => (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
              path === item.href
                ? 'bg-amber-50 text-amber-800'
                : 'text-gray-600 hover:bg-gray-50'
            }`}
          >
            <span>{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>

      <div className="p-4 border-t">
        <form action="/api/admin/logout" method="POST">
          <button
            type="submit"
            className="w-full text-left text-sm text-gray-400 hover:text-gray-600 px-3 py-2"
          >
            Sign out
          </button>
        </form>
      </div>
    </aside>
  );
}
```

### 6.8 Products List Page

```typescript
// app/(admin)/products/page.tsx
import { getServiceClient } from '@/lib/supabase';
import Link from 'next/link';
import { requireAdmin } from '@/lib/admin-auth';
import { deleteProduct } from './actions';

export default async function ProductsPage() {
  await requireAdmin();

  const supabase = getServiceClient();
  const { data: products, error } = await supabase
    .from('products')
    .select('id, name, category, price, in_stock, images, created_at')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });

  if (error) throw error;

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold font-heading">Products ({products?.length ?? 0})</h1>
        <Link
          href="/admin/products/new"
          className="bg-amber-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-amber-700"
        >
          + Add Product
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left p-4 font-medium text-gray-500">Product</th>
              <th className="text-left p-4 font-medium text-gray-500">Category</th>
              <th className="text-left p-4 font-medium text-gray-500">Price</th>
              <th className="text-left p-4 font-medium text-gray-500">Stock</th>
              <th className="p-4"></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {products?.map(product => (
              <tr key={product.id} className="hover:bg-gray-50">
                <td className="p-4">
                  <div className="flex items-center gap-3">
                    {product.images[0] && (
                      <img
                        src={product.images[0]}
                        alt={product.name}
                        className="w-10 h-10 rounded object-cover"
                      />
                    )}
                    <div>
                      <div className="font-medium">{product.name}</div>
                      <div className="text-gray-400 text-xs">{product.id}</div>
                    </div>
                  </div>
                </td>
                <td className="p-4 text-gray-600">{product.category}</td>
                <td className="p-4">₹{product.price.toLocaleString('en-IN')}</td>
                <td className="p-4">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    product.in_stock ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {product.in_stock ? 'In Stock' : 'Out of Stock'}
                  </span>
                </td>
                <td className="p-4">
                  <div className="flex gap-2">
                    <Link href={`/admin/products/${product.id}`} className="text-blue-600 hover:underline text-xs">
                      Edit
                    </Link>
                    <form action={deleteProduct.bind(null, product.id)}>
                      <button type="submit" className="text-red-500 hover:underline text-xs">
                        Delete
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

### 6.9 Product Create/Edit Server Actions

```typescript
// app/(admin)/products/actions.ts
'use server';

import { getServiceClient } from '@/lib/supabase';
import { requireAdmin } from '@/lib/admin-auth';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

export interface ProductFormData {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  category: string;
  metal?: string;
  price: number;
  old_price?: number;
  images: string[];
  tags: string[];
  in_stock: boolean;
  is_featured: boolean;
  sort_order: number;
  weight_grams?: number;
  sku?: string;
}

export async function createProduct(data: ProductFormData): Promise<void> {
  await requireAdmin();

  // Validate ID uniqueness and format
  if (!/^[a-z0-9-]+$/.test(data.id)) {
    throw new Error('Product ID must be lowercase letters, numbers, and hyphens only');
  }

  const supabase = getServiceClient();
  const { error } = await supabase
    .from('products')
    .insert({
      id: data.id,
      name: data.name.trim(),
      subtitle: data.subtitle.trim(),
      description: data.description.trim(),
      category: data.category,
      metal: data.metal || null,
      price: data.price,
      old_price: data.old_price || null,
      images: data.images,
      tags: data.tags,
      in_stock: data.in_stock,
      is_featured: data.is_featured,
      sort_order: data.sort_order,
      weight_grams: data.weight_grams || null,
      sku: data.sku || null,
    });

  if (error) throw new Error(error.message);

  revalidatePath('/admin/products');
  revalidatePath('/');  // Refresh storefront
  redirect('/admin/products');
}

export async function updateProduct(id: string, data: Partial<ProductFormData>): Promise<void> {
  await requireAdmin();

  const supabase = getServiceClient();
  const { error } = await supabase
    .from('products')
    .update({
      ...data,
      name: data.name?.trim(),
      subtitle: data.subtitle?.trim(),
      description: data.description?.trim(),
    })
    .eq('id', id);

  if (error) throw new Error(error.message);

  revalidatePath('/admin/products');
  revalidatePath(`/products/${id}`);
  revalidatePath('/');
}

export async function deleteProduct(id: string): Promise<void> {
  await requireAdmin();

  const supabase = getServiceClient();

  // First, delete images from storage
  const { data: product } = await supabase
    .from('products')
    .select('images')
    .eq('id', id)
    .single();

  if (product?.images?.length) {
    const paths = product.images.map((url: string) => {
      // Extract path from public URL
      const match = url.match(/product-images\/(.+)/);
      return match ? match[1] : null;
    }).filter(Boolean);

    if (paths.length > 0) {
      await supabase.storage.from('product-images').remove(paths);
    }
  }

  const { error } = await supabase.from('products').delete().eq('id', id);
  if (error) throw new Error(error.message);

  revalidatePath('/admin/products');
  revalidatePath('/');
}

export async function toggleStock(id: string, inStock: boolean): Promise<void> {
  await requireAdmin();

  const supabase = getServiceClient();
  await supabase.from('products').update({ in_stock: inStock }).eq('id', id);
  revalidatePath('/admin/products');
}
```

### 6.10 Login Page

```typescript
// app/(admin)/login/page.tsx
'use client';

import { useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import { useRouter } from 'next/navigation';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setError('Invalid credentials');
      setLoading(false);
      return;
    }

    router.push('/admin');
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <div className="bg-white rounded-xl shadow-sm border p-8 w-full max-w-sm">
        <h1 className="font-heading text-2xl font-bold text-center mb-2">Jewelles</h1>
        <p className="text-gray-400 text-sm text-center mb-6">Admin Panel</p>

        <form onSubmit={handleLogin} className="space-y-4">
          <input
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="Admin email"
            required
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Password"
            required
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
          />

          {error && <p className="text-red-500 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-amber-600 text-white py-2 rounded-lg text-sm font-medium hover:bg-amber-700 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
```

---

## 7. Razorpay Payment Integration

### 7.1 Overview

The Razorpay integration has two distinct phases:

1. **Order Creation** — When a customer clicks "Place Order", your server creates a Razorpay order and returns an `order_id`. The client-side Razorpay checkout uses this `order_id` to open the payment modal.

2. **Payment Verification** — After payment, Razorpay sends a webhook to your server with the payment result. Your server verifies the HMAC signature and updates the order status in Supabase.

### 7.2 Storefront: Create Order API Route

```typescript
// app/api/checkout/create-order/route.ts
import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { getServiceClient } from '@/lib/supabase';
import { nanoid } from 'nanoid';

const razorpay = new Razorpay({
  key_id: process.env.RAZORPAY_KEY_ID!,
  key_secret: process.env.RAZORPAY_KEY_SECRET!,
});

export interface CreateOrderBody {
  items: Array<{
    product_id: string;
    name: string;
    price: number;  // in INR
    quantity: number;
    image_url?: string;
  }>;
  customer: {
    name: string;
    email: string;
    phone?: string;
  };
  shipping_address: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    pincode: string;
    country: string;
  };
}

export async function POST(request: NextRequest) {
  try {
    const body: CreateOrderBody = await request.json();

    // Calculate totals
    const subtotal = body.items.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );
    const shipping = subtotal >= 999 ? 0 : 79;  // Free shipping above ₹999
    const total = subtotal + shipping;
    const totalPaise = Math.round(total * 100);

    // Create Razorpay order
    const rzpOrder = await razorpay.orders.create({
      amount: totalPaise,
      currency: 'INR',
      receipt: `receipt_${nanoid(10)}`,
      notes: {
        customer_email: body.customer.email,
        customer_name: body.customer.name,
      },
    });

    // Save order to Supabase
    const supabase = getServiceClient();
    const { data: order, error } = await supabase
      .from('orders')
      .insert({
        customer_name: body.customer.name,
        customer_email: body.customer.email,
        customer_phone: body.customer.phone,
        shipping_address: body.shipping_address,
        items: body.items,
        subtotal_paise: Math.round(subtotal * 100),
        shipping_paise: Math.round(shipping * 100),
        total_paise: totalPaise,
        razorpay_order_id: rzpOrder.id,
        status: 'pending',
        payment_status: 'unpaid',
      })
      .select('id')
      .single();

    if (error) throw error;

    return NextResponse.json({
      razorpay_order_id: rzpOrder.id,
      amount: totalPaise,
      currency: 'INR',
      order_id: order.id,
      key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    });
  } catch (error) {
    console.error('[checkout] Create order error:', error);
    return NextResponse.json(
      { error: 'Failed to create order' },
      { status: 500 }
    );
  }
}
```

### 7.3 Storefront: Checkout Component

```typescript
// components/checkout/RazorpayCheckout.tsx
'use client';

import { useCallback } from 'react';
import type { CreateOrderBody } from '@/app/api/checkout/create-order/route';

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => { open: () => void };
  }
}

interface RazorpayCheckoutProps {
  orderData: CreateOrderBody;
  onSuccess: (orderId: string) => void;
  onFailure: (error: string) => void;
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise(resolve => {
    if (document.getElementById('razorpay-script')) {
      resolve(true);
      return;
    }
    const script = document.createElement('script');
    script.id = 'razorpay-script';
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function RazorpayCheckout({
  orderData,
  onSuccess,
  onFailure,
}: RazorpayCheckoutProps) {
  const handlePayment = useCallback(async () => {
    const loaded = await loadRazorpayScript();
    if (!loaded) {
      onFailure('Payment gateway failed to load. Check your internet connection.');
      return;
    }

    try {
      // Create order on server
      const res = await fetch('/api/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData),
      });

      if (!res.ok) throw new Error('Order creation failed');

      const { razorpay_order_id, amount, currency, order_id, key_id } =
        await res.json();

      // Open Razorpay checkout
      const rzp = new window.Razorpay({
        key: key_id,
        amount,
        currency,
        order_id: razorpay_order_id,
        name: 'Jewelles',
        description: 'Jewelry Purchase',
        image: '/logo.png',
        prefill: {
          name: orderData.customer.name,
          email: orderData.customer.email,
          contact: orderData.customer.phone,
        },
        theme: { color: '#832729' },
        handler: function (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) {
          // Payment callback — also verified via webhook
          onSuccess(order_id);
        },
        modal: {
          ondismiss: function () {
            // User closed modal without paying — order remains 'pending'
          },
        },
      });

      rzp.open();
    } catch (error) {
      onFailure('Failed to initiate payment. Please try again.');
    }
  }, [orderData, onSuccess, onFailure]);

  return (
    <button
      onClick={handlePayment}
      className="w-full bg-amber-600 text-white py-3 px-6 rounded-lg font-semibold hover:bg-amber-700 transition-colors"
    >
      Pay Now with Razorpay
    </button>
  );
}
```

---

## 8. Order Management & Tracking

### 8.1 Razorpay Webhook Handler

This is the most critical piece of the payment system. **Never trust client-side payment confirmation alone.** Always verify on the server via webhook.

```typescript
// app/api/webhooks/razorpay/route.ts
import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { getServiceClient } from '@/lib/supabase';

// CRITICAL: Disable body parsing — we need the raw body for signature verification
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const body = await request.text();  // Raw body — do NOT use request.json()
  const signature = request.headers.get('x-razorpay-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Missing signature' }, { status: 400 });
  }

  // Verify HMAC-SHA256 signature
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET!)
    .update(body)
    .digest('hex');

  const isValid = crypto.timingSafeEqual(
    Buffer.from(signature, 'hex'),
    Buffer.from(expectedSignature, 'hex')
  );

  if (!isValid) {
    console.error('[webhook] Invalid Razorpay signature');
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 });
  }

  const payload = JSON.parse(body);
  const event = payload.event as string;

  console.log(`[webhook] Event: ${event}`);

  const supabase = getServiceClient();

  try {
    switch (event) {
      case 'payment.captured': {
        const payment = payload.payload.payment.entity;
        const razorpayOrderId = payment.order_id;

        await supabase
          .from('orders')
          .update({
            payment_status: 'paid',
            status: 'processing',
            razorpay_payment_id: payment.id,
            razorpay_signature: signature,
          })
          .eq('razorpay_order_id', razorpayOrderId);

        // Log the status change
        const { data: order } = await supabase
          .from('orders')
          .select('id')
          .eq('razorpay_order_id', razorpayOrderId)
          .single();

        if (order) {
          await supabase.from('order_status_log').insert({
            order_id: order.id,
            old_status: 'pending',
            new_status: 'processing',
            changed_by: 'webhook',
            note: `Payment captured: ${payment.id}`,
          });
        }
        break;
      }

      case 'payment.failed': {
        const payment = payload.payload.payment.entity;
        const razorpayOrderId = payment.order_id;

        await supabase
          .from('orders')
          .update({
            payment_status: 'failed',
            status: 'pending',
          })
          .eq('razorpay_order_id', razorpayOrderId);
        break;
      }

      case 'refund.created': {
        const refund = payload.payload.refund.entity;
        const paymentId = refund.payment_id;

        await supabase
          .from('orders')
          .update({
            payment_status: 'refunded',
            status: 'refunded',
          })
          .eq('razorpay_payment_id', paymentId);
        break;
      }

      case 'order.paid': {
        // Additional confirmation — order.paid fires after payment.captured
        // Use this as a secondary confirmation if needed
        break;
      }

      default:
        // Unknown event — log and ignore
        console.log(`[webhook] Unhandled event: ${event}`);
    }
  } catch (error) {
    console.error('[webhook] Database update error:', error);
    // Return 500 so Razorpay retries
    return NextResponse.json({ error: 'Database error' }, { status: 500 });
  }

  // Always return 200 to acknowledge receipt
  return NextResponse.json({ received: true });
}
```

**Register this webhook URL in Razorpay Dashboard:**
- URL: `https://your-domain.com/api/webhooks/razorpay`
- Events to subscribe: `payment.captured`, `payment.failed`, `refund.created`, `order.paid`
- Secret: Set `RAZORPAY_WEBHOOK_SECRET` in your `.env.local`

### 8.2 Admin Orders Dashboard

```typescript
// app/(admin)/orders/page.tsx
import { getServiceClient } from '@/lib/supabase';
import { requireAdmin } from '@/lib/admin-auth';
import Link from 'next/link';

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-700',
  awaiting_payment: 'bg-orange-100 text-orange-700',
  processing: 'bg-blue-100 text-blue-700',
  shipped: 'bg-purple-100 text-purple-700',
  delivered: 'bg-green-100 text-green-700',
  cancelled: 'bg-gray-100 text-gray-600',
  refunded: 'bg-red-100 text-red-700',
};

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: { status?: string };
}) {
  await requireAdmin();

  const supabase = getServiceClient();

  let query = supabase
    .from('orders')
    .select(`
      id,
      customer_name,
      customer_email,
      total_paise,
      status,
      payment_status,
      razorpay_order_id,
      created_at
    `)
    .order('created_at', { ascending: false })
    .limit(100);

  if (searchParams.status) {
    query = query.eq('status', searchParams.status);
  }

  const { data: orders, error } = await query;
  if (error) throw error;

  // Revenue stats
  const paidOrders = orders?.filter(o => o.payment_status === 'paid') ?? [];
  const totalRevenue = paidOrders.reduce((sum, o) => sum + o.total_paise, 0) / 100;

  return (
    <div>
      {/* Stats strip */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Orders" value={orders?.length ?? 0} />
        <StatCard label="Paid" value={paidOrders.length} />
        <StatCard label="Revenue" value={`₹${totalRevenue.toLocaleString('en-IN')}`} />
        <StatCard
          label="Processing"
          value={orders?.filter(o => o.status === 'processing').length ?? 0}
        />
      </div>

      {/* Status filter */}
      <div className="flex gap-2 mb-4 flex-wrap">
        {['all', 'pending', 'processing', 'shipped', 'delivered', 'cancelled'].map(s => (
          <Link
            key={s}
            href={s === 'all' ? '/admin/orders' : `/admin/orders?status=${s}`}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
              (s === 'all' && !searchParams.status) || searchParams.status === s
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-white text-gray-600 border-gray-200 hover:border-amber-400'
            }`}
          >
            {s.charAt(0).toUpperCase() + s.slice(1)}
          </Link>
        ))}
      </div>

      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left p-4 font-medium text-gray-500">Order</th>
              <th className="text-left p-4 font-medium text-gray-500">Customer</th>
              <th className="text-left p-4 font-medium text-gray-500">Total</th>
              <th className="text-left p-4 font-medium text-gray-500">Status</th>
              <th className="text-left p-4 font-medium text-gray-500">Date</th>
              <th className="p-4"></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {orders?.map(order => (
              <tr key={order.id} className="hover:bg-gray-50">
                <td className="p-4 font-mono text-xs text-gray-500">
                  {order.id.slice(0, 8)}...
                </td>
                <td className="p-4">
                  <div className="font-medium">{order.customer_name}</div>
                  <div className="text-gray-400 text-xs">{order.customer_email}</div>
                </td>
                <td className="p-4 font-medium">
                  ₹{(order.total_paise / 100).toLocaleString('en-IN')}
                </td>
                <td className="p-4">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${STATUS_COLORS[order.status] ?? ''}`}>
                    {order.status}
                  </span>
                </td>
                <td className="p-4 text-gray-500 text-xs">
                  {new Date(order.created_at).toLocaleDateString('en-IN')}
                </td>
                <td className="p-4">
                  <Link href={`/admin/orders/${order.id}`} className="text-blue-600 text-xs hover:underline">
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-white rounded-xl border p-4">
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-gray-500 text-sm mt-1">{label}</div>
    </div>
  );
}
```

### 8.3 Order Detail Page with Status Update

```typescript
// app/(admin)/orders/[id]/page.tsx
import { getServiceClient } from '@/lib/supabase';
import { requireAdmin } from '@/lib/admin-auth';
import { updateOrderStatus, addTrackingInfo } from './actions';

export default async function OrderDetailPage({
  params,
}: {
  params: { id: string };
}) {
  await requireAdmin();

  const supabase = getServiceClient();

  const [{ data: order }, { data: log }] = await Promise.all([
    supabase.from('orders').select('*').eq('id', params.id).single(),
    supabase
      .from('order_status_log')
      .select('*')
      .eq('order_id', params.id)
      .order('created_at', { ascending: true }),
  ]);

  if (!order) return <div>Order not found</div>;

  const items = order.items as Array<{
    product_id: string;
    name: string;
    price: number;
    quantity: number;
    image_url?: string;
  }>;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-xl font-bold">Order #{order.id.slice(0, 8)}</h1>
          <p className="text-gray-500 text-sm mt-1">
            Placed on {new Date(order.created_at).toLocaleString('en-IN')}
          </p>
        </div>
        <div className="flex gap-2">
          {/* Quick status update */}
          <form action={updateOrderStatus.bind(null, order.id, 'shipped')}>
            <button
              type="submit"
              disabled={order.status !== 'processing'}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm disabled:opacity-30"
            >
              Mark Shipped
            </button>
          </form>
          <form action={updateOrderStatus.bind(null, order.id, 'delivered')}>
            <button
              type="submit"
              disabled={order.status !== 'shipped'}
              className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm disabled:opacity-30"
            >
              Mark Delivered
            </button>
          </form>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {/* Customer & Shipping */}
        <div className="bg-white rounded-xl border p-4">
          <h2 className="font-semibold mb-3">Customer</h2>
          <p className="font-medium">{order.customer_name}</p>
          <p className="text-gray-500 text-sm">{order.customer_email}</p>
          {order.customer_phone && <p className="text-gray-500 text-sm">{order.customer_phone}</p>}
          <h3 className="font-medium mt-4 mb-2 text-sm">Shipping Address</h3>
          <div className="text-gray-600 text-sm">
            <p>{order.shipping_address.line1}</p>
            {order.shipping_address.line2 && <p>{order.shipping_address.line2}</p>}
            <p>{order.shipping_address.city}, {order.shipping_address.state}</p>
            <p>{order.shipping_address.pincode}</p>
          </div>
        </div>

        {/* Payment */}
        <div className="bg-white rounded-xl border p-4">
          <h2 className="font-semibold mb-3">Payment</h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Status</span>
              <span className={`font-medium ${order.payment_status === 'paid' ? 'text-green-600' : 'text-red-500'}`}>
                {order.payment_status.toUpperCase()}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Subtotal</span>
              <span>₹{(order.subtotal_paise / 100).toLocaleString('en-IN')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Shipping</span>
              <span>{order.shipping_paise === 0 ? 'Free' : `₹${order.shipping_paise / 100}`}</span>
            </div>
            <div className="flex justify-between font-semibold border-t pt-2">
              <span>Total</span>
              <span>₹{(order.total_paise / 100).toLocaleString('en-IN')}</span>
            </div>
          </div>
          {order.razorpay_payment_id && (
            <p className="text-xs text-gray-400 mt-3 font-mono">
              Payment ID: {order.razorpay_payment_id}
            </p>
          )}
        </div>
      </div>

      {/* Items */}
      <div className="bg-white rounded-xl border p-4">
        <h2 className="font-semibold mb-3">Items</h2>
        <div className="space-y-3">
          {items.map((item, i) => (
            <div key={i} className="flex items-center gap-3">
              {item.image_url && (
                <img src={item.image_url} alt={item.name} className="w-12 h-12 rounded object-cover" />
              )}
              <div className="flex-1">
                <p className="font-medium text-sm">{item.name}</p>
                <p className="text-gray-400 text-xs">Qty: {item.quantity}</p>
              </div>
              <p className="font-medium">₹{(item.price * item.quantity).toLocaleString('en-IN')}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Tracking */}
      <div className="bg-white rounded-xl border p-4">
        <h2 className="font-semibold mb-3">Tracking Information</h2>
        <form action={addTrackingInfo.bind(null, order.id)} className="grid grid-cols-3 gap-3">
          <input
            name="courier_name"
            defaultValue={order.courier_name ?? ''}
            placeholder="Courier (e.g. BlueDart)"
            className="border rounded-lg px-3 py-2 text-sm"
          />
          <input
            name="tracking_number"
            defaultValue={order.tracking_number ?? ''}
            placeholder="Tracking Number"
            className="border rounded-lg px-3 py-2 text-sm"
          />
          <input
            name="estimated_delivery"
            type="date"
            defaultValue={order.estimated_delivery ?? ''}
            className="border rounded-lg px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="col-span-3 bg-gray-800 text-white py-2 rounded-lg text-sm"
          >
            Save Tracking Info
          </button>
        </form>
      </div>

      {/* Status Timeline */}
      <div className="bg-white rounded-xl border p-4">
        <h2 className="font-semibold mb-3">Status Timeline</h2>
        <div className="space-y-3">
          {log?.map(entry => (
            <div key={entry.id} className="flex gap-3 text-sm">
              <span className="text-gray-400 text-xs w-32 shrink-0">
                {new Date(entry.created_at).toLocaleString('en-IN', { dateStyle: 'short', timeStyle: 'short' })}
              </span>
              <span className="font-medium">{entry.new_status}</span>
              {entry.note && <span className="text-gray-400">{entry.note}</span>}
              <span className="text-gray-300 text-xs">({entry.changed_by})</span>
            </div>
          ))}
          {(!log || log.length === 0) && (
            <p className="text-gray-400 text-sm">No status changes yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
```

### 8.4 Order Status Update Actions

```typescript
// app/(admin)/orders/[id]/actions.ts
'use server';

import { getServiceClient } from '@/lib/supabase';
import { requireAdmin } from '@/lib/admin-auth';
import { revalidatePath } from 'next/cache';

export async function updateOrderStatus(id: string, newStatus: string): Promise<void> {
  await requireAdmin();

  const supabase = getServiceClient();
  const { data: order } = await supabase
    .from('orders')
    .select('status')
    .eq('id', id)
    .single();

  await supabase.from('orders').update({ status: newStatus }).eq('id', id);

  await supabase.from('order_status_log').insert({
    order_id: id,
    old_status: order?.status,
    new_status: newStatus,
    changed_by: 'admin',
  });

  revalidatePath(`/admin/orders/${id}`);
  revalidatePath('/admin/orders');
}

export async function addTrackingInfo(
  id: string,
  formData: FormData
): Promise<void> {
  await requireAdmin();

  const supabase = getServiceClient();
  await supabase
    .from('orders')
    .update({
      courier_name: formData.get('courier_name') as string,
      tracking_number: formData.get('tracking_number') as string,
      estimated_delivery: formData.get('estimated_delivery') as string || null,
    })
    .eq('id', id);

  revalidatePath(`/admin/orders/${id}`);
}
```

### 8.5 Customer Order Tracking Page (Storefront)

A simple public order tracker — no login needed, just order ID + email:

```typescript
// app/track-order/page.tsx
'use client';

import { useState } from 'react';

export default function TrackOrderPage() {
  const [orderId, setOrderId] = useState('');
  const [email, setEmail] = useState('');
  const [order, setOrder] = useState<null | Record<string, unknown>>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    const res = await fetch(`/api/orders/track?id=${orderId}&email=${email}`);
    if (!res.ok) {
      setError('Order not found. Check your order ID and email.');
      setLoading(false);
      return;
    }

    const data = await res.json();
    setOrder(data);
    setLoading(false);
  };

  return (
    <main className="max-w-lg mx-auto py-16 px-4">
      <h1 className="text-2xl font-heading font-bold text-center mb-2">Track Your Order</h1>
      <p className="text-gray-500 text-center mb-8">
        Enter your order ID and email to see your order status.
      </p>

      <form onSubmit={handleTrack} className="space-y-4">
        <input
          value={orderId}
          onChange={e => setOrderId(e.target.value)}
          placeholder="Order ID"
          required
          className="w-full border rounded-lg px-4 py-3 text-sm"
        />
        <input
          type="email"
          value={email}
          onChange={e => setEmail(e.target.value)}
          placeholder="Email address used for order"
          required
          className="w-full border rounded-lg px-4 py-3 text-sm"
        />
        {error && <p className="text-red-500 text-sm">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full bg-amber-600 text-white py-3 rounded-lg font-medium"
        >
          {loading ? 'Tracking...' : 'Track Order'}
        </button>
      </form>

      {order && (
        <div className="mt-8 bg-white rounded-xl border p-6 space-y-4">
          {/* Order status display */}
          <div>
            <p className="text-sm text-gray-500">Status</p>
            <p className="font-semibold text-lg capitalize">{String(order.status)}</p>
          </div>
          {order.tracking_number && (
            <div>
              <p className="text-sm text-gray-500">Tracking Number</p>
              <p className="font-medium">{String(order.tracking_number)} ({String(order.courier_name)})</p>
            </div>
          )}
          {order.estimated_delivery && (
            <div>
              <p className="text-sm text-gray-500">Estimated Delivery</p>
              <p className="font-medium">
                {new Date(String(order.estimated_delivery)).toLocaleDateString('en-IN', { dateStyle: 'long' })}
              </p>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
```

```typescript
// app/api/orders/track/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getServiceClient } from '@/lib/supabase';

export async function GET(request: NextRequest) {
  const id = request.nextUrl.searchParams.get('id');
  const email = request.nextUrl.searchParams.get('email');

  if (!id || !email) {
    return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
  }

  const supabase = getServiceClient();
  const { data, error } = await supabase
    .from('orders')
    .select('id, status, tracking_number, courier_name, estimated_delivery, created_at, items, total_paise')
    .eq('id', id)
    .eq('customer_email', email.toLowerCase())
    .single();

  if (error || !data) {
    return NextResponse.json({ error: 'Order not found' }, { status: 404 });
  }

  return NextResponse.json(data);
}
```

---

## 9. Security Architecture

### 9.1 The Three Security Layers

```
Layer 1: Middleware (app/middleware.ts)
  → Checks Supabase session cookie
  → Redirects to /admin/login if no valid session
  → Fast: runs at the edge before any page renders

Layer 2: Layout Guard (app/(admin)/layout.tsx)
  → Calls requireAdmin() which re-validates with supabase.auth.getUser()
  → getUser() makes a server-to-server request to Supabase — cannot be spoofed
  → Email check: user.email === ADMIN_EMAIL

Layer 3: Server Actions (all mutations)
  → Every Server Action calls requireAdmin() at the top
  → Server Actions are callable directly via fetch — do NOT assume the layout guard protects them
  → Uses service_role key — never exposed to client
```

### 9.2 Service Role Key Protection

The `SUPABASE_SERVICE_ROLE_KEY` already exists in your project and is used in `lib/supabase.ts`. Ensure these rules are followed:

```typescript
// CORRECT — server-only contexts
// ✓ API routes (app/api/**/route.ts)
// ✓ Server Actions ('use server')
// ✓ Server Components (no 'use client')
// ✓ middleware.ts

// WRONG — will expose key in client bundle
// ✗ 'use client' components
// ✗ Any file that imports into 'use client' code
// ✗ NEXT_PUBLIC_ prefix (never do NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY)
```

Add this to `next.config.ts` to prevent accidental client exposure:

```typescript
// next.config.ts
const nextConfig = {
  serverExternalPackages: ['razorpay'],
  // ... existing config
};
```

### 9.3 Webhook Security

The webhook endpoint at `/api/webhooks/razorpay` is publicly accessible by design (Razorpay needs to call it). The HMAC-SHA256 signature verification is the only authentication. Key points:

- Always read the raw body with `request.text()` before any JSON parsing
- Use `crypto.timingSafeEqual()` — not `===` — to prevent timing attacks
- Return `500` on database errors so Razorpay retries the webhook (it has automatic retry logic with exponential backoff)
- Return `200` on unhandled event types — do not return `400` or Razorpay will keep retrying

### 9.4 Rate Limiting for Checkout API

Your order creation endpoint at `/api/checkout/create-order` should be rate limited to prevent abuse:

```typescript
// lib/rate-limit.ts
const requestCounts = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(ip: string, maxRequests = 10, windowMs = 60000): boolean {
  const now = Date.now();
  const record = requestCounts.get(ip);

  if (!record || now > record.resetAt) {
    requestCounts.set(ip, { count: 1, resetAt: now + windowMs });
    return true;
  }

  if (record.count >= maxRequests) return false;

  record.count++;
  return true;
}

// In the create-order route:
const ip = request.headers.get('x-forwarded-for') ?? 'unknown';
if (!checkRateLimit(ip)) {
  return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
}
```

### 9.5 Input Validation for Product Forms

All product form data flows through Server Actions. Add validation before the Supabase insert:

```typescript
// lib/validate-product.ts
export interface ProductValidationError {
  field: string;
  message: string;
}

export function validateProductData(data: Record<string, unknown>): ProductValidationError[] {
  const errors: ProductValidationError[] = [];

  if (!data.name || typeof data.name !== 'string' || data.name.trim().length < 2) {
    errors.push({ field: 'name', message: 'Product name must be at least 2 characters' });
  }

  const price = Number(data.price);
  if (isNaN(price) || price <= 0 || price > 10000000) {
    errors.push({ field: 'price', message: 'Price must be a positive number under ₹1 crore' });
  }

  const validCategories = ['earrings', 'necklaces', 'rings', 'bangles', 'anklets', 'idols'];
  if (!validCategories.includes(data.category as string)) {
    errors.push({ field: 'category', message: 'Invalid category' });
  }

  if (Array.isArray(data.images) && data.images.length > 10) {
    errors.push({ field: 'images', message: 'Maximum 10 images per product' });
  }

  return errors;
}
```

---

## 10. Performance Optimization for Free Tier

### 10.1 The Wake-Up Latency Problem

Free tier databases can have a cold-start delay of 1–3 seconds after the project pauses. Even with the GitHub Actions keep-alive ping, deploy the following defense:

```typescript
// lib/supabase-with-retry.ts
export async function queryWithRetry<T>(
  queryFn: () => Promise<{ data: T | null; error: unknown }>,
  maxRetries = 2
): Promise<T> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const { data, error } = await queryFn();
    if (!error && data !== null) return data;

    if (attempt < maxRetries) {
      // Exponential backoff: 500ms, 1000ms
      await new Promise(resolve => setTimeout(resolve, 500 * Math.pow(2, attempt)));
    } else {
      throw error ?? new Error('Query returned null');
    }
  }
  throw new Error('Max retries exceeded');
}
```

### 10.2 Static Generation for Product Pages

Migrate the storefront to use Supabase data with `generateStaticParams` and a 1-hour revalidation window. This means product pages are served as static HTML — Supabase is not queried on each request:

```typescript
// app/products/[id]/page.tsx
import { getServiceClient } from '@/lib/supabase';

// Revalidate product pages every hour
export const revalidate = 3600;

export async function generateStaticParams() {
  const supabase = getServiceClient();
  const { data } = await supabase.from('products').select('id');
  return (data ?? []).map(p => ({ id: p.id }));
}
```

### 10.3 Product List Caching with `unstable_cache`

```typescript
// lib/products.ts
import { unstable_cache } from 'next/cache';
import { getServiceClient } from './supabase';

export const getProducts = unstable_cache(
  async (category?: string) => {
    const supabase = getServiceClient();
    let query = supabase
      .from('products')
      .select('*')
      .eq('in_stock', true)
      .order('sort_order')
      .order('created_at', { ascending: false });

    if (category) query = query.eq('category', category);

    const { data, error } = await query;
    if (error) throw error;
    return data ?? [];
  },
  ['products'],
  { revalidate: 3600, tags: ['products'] }  // Cache 1 hour, bust with revalidateTag('products')
);
```

When an admin updates a product, call `revalidateTag('products')` in the Server Action to bust the cache immediately.

### 10.4 Database Indexing Strategy

The SQL schemas above already include indexes. The most important ones for Jewelles's query patterns are:

```sql
-- Most common storefront queries
-- 1. Homepage: all featured products
select * from products where is_featured = true and in_stock = true order by sort_order;
-- → idx_products_is_featured covers this

-- 2. Category page: products by category
select * from products where category = 'earrings' and in_stock = true order by sort_order;
-- → idx_products_category covers this

-- 3. Admin orders: filter by status
select * from orders where status = 'processing' order by created_at desc;
-- → idx_orders_status covers this

-- 4. Webhook: find order by Razorpay order ID
select * from orders where razorpay_order_id = 'order_xxx';
-- → idx_orders_razorpay_order_id covers this (unique index = O(1))
```

Run `EXPLAIN ANALYZE` in Supabase's SQL editor to verify any slow query is using an index.

### 10.5 Connection Pooler URL

For any code that uses direct PostgreSQL connections (if you add Prisma or Drizzle later), always use the connection pooler URL from Supabase Dashboard → Settings → Database → Connection Pooling:

```
postgresql://postgres:[PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true
```

Your current `@supabase/supabase-js` client does not need this — it uses the HTTP API (PostgREST). This note is for future-proofing.

---

## 11. Deployment Checklist

### 11.1 Before Going Live

- [ ] Create a Supabase Auth user with `ADMIN_EMAIL` in Supabase Dashboard → Authentication → Users
- [ ] Run the SQL schemas (Section 4) in Supabase SQL Editor
- [ ] Create the `product-images` storage bucket (Section 5.1)
- [ ] Set up `.github/workflows/supabase-keepalive.yml` (Section 3.2) and add `SUPABASE_ANON_KEY` as a GitHub secret
- [ ] Migrate existing products from `products.json` to the `products` table (one-time migration script below)
- [ ] Switch `RAZORPAY_KEY_ID` from `rzp_test_` to `rzp_live_` and update `RAZORPAY_KEY_SECRET`
- [ ] Register the webhook URL in Razorpay Dashboard with the correct `RAZORPAY_WEBHOOK_SECRET`
- [ ] Test the entire payment flow end-to-end in test mode before switching to live keys
- [ ] Add `ikdyvwitgwifrgrdndca.supabase.co` to `next.config.ts` `images.remotePatterns`
- [ ] Set `ADMIN_EMAIL` in your hosting environment variables (Vercel/Netlify)

### 11.2 One-Time Products Migration Script

Run this once to seed your Supabase `products` table from the existing JSON:

```typescript
// scripts/migrate-products.ts
// Run with: npx ts-node --project tsconfig.json scripts/migrate-products.ts

import { createClient } from '@supabase/supabase-js';
import products from '../app/utils/products.json';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

async function migrate() {
  console.log(`Migrating ${products.length} products...`);

  for (const product of products as Array<{
    id: string;
    name: string;
    subtitle?: string;
    category: string;
    price: number;
    oldPrice?: number;
    images: string[];
    description?: string;
  }>) {
    const { error } = await supabase.from('products').upsert({
      id: product.id,
      name: product.name,
      subtitle: product.subtitle ?? '',
      description: product.description ?? '',
      category: product.category,
      price: product.price,
      old_price: product.oldPrice ?? null,
      images: product.images,
      in_stock: true,
      is_featured: false,
      sort_order: 0,
      tags: [product.category],
    });

    if (error) {
      console.error(`Failed to migrate ${product.id}:`, error.message);
    } else {
      console.log(`✓ Migrated: ${product.id}`);
    }
  }

  console.log('Migration complete.');
}

migrate();
```

### 11.3 Recommended Build Order

Build the admin panel in this exact sequence to always have a working demo at each step:

**Day 1 — Foundation (4–5 hours)**
1. Run SQL schemas in Supabase
2. Set up `@supabase/ssr`, `lib/supabase-server.ts`, `lib/admin-auth.ts`
3. Create `middleware.ts`
4. Build `app/(admin)/login/page.tsx` — test login works
5. Build `app/(admin)/layout.tsx` with sidebar
6. Build products list page with read-only data from Supabase

**Day 2 — Products CRUD (4–5 hours)**
1. Create product form (new + edit) with `ImageUrlInput` component — paste any external URL
2. Wire up `createProduct`, `updateProduct`, `deleteProduct` Server Actions
3. Run the migration script to populate products from JSON
4. Test creating a product from the admin panel end-to-end

**Day 3 — Razorpay + Orders (4–5 hours)**
1. Install `razorpay`, add env vars
2. Build `/api/checkout/create-order` route
3. Build `RazorpayCheckout` component
4. Build `/api/webhooks/razorpay` handler
5. Test full payment flow in Razorpay test mode
6. Build admin orders list and detail pages
7. Build customer tracking page

---

## Package Summary

```json
{
  "new dependencies": {
    "razorpay": "^2.9.4",
    "@supabase/ssr": "^0.5.2"
  },
  "no new devDependencies required": true,
  "UI uses existing": ["@mui/material", "tailwindcss", "@mui/icons-material"],
  "total bundle impact": "~50 KB (razorpay is server-only, @supabase/ssr is minimal)"
}
```

---

*Sources consulted for this guide:*
- [Supabase Pricing & Free Tier](https://supabase.com/pricing)
- [Supabase Pricing 2026 Full Breakdown — MetaCTO](https://www.metacto.com/blogs/the-true-cost-of-supabase-a-comprehensive-guide-to-pricing-integration-and-maintenance)
- [Supabase Free Tier Freetiers.com Infographic](https://www.freetiers.com/directory/supabase)
- [Supabase Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control)
- [Setting Up Server-Side Auth for Next.js — Supabase Docs](https://supabase.com/docs/guides/auth/server-side/nextjs)
- [Refine.dev Admin Panel with Supabase](https://refine.dev/blog/admin-panel-with-supabase/)
- [Refine.dev GitHub](https://github.com/refinedev/refine)
- [Payload CMS GitHub](https://github.com/payloadcms/payload)
- [Razorpay Webhook Payloads — Payments](https://razorpay.com/docs/webhooks/payloads/payments/)
- [Razorpay Webhook Payloads — Orders](https://razorpay.com/docs/webhooks/payloads/orders/)
- [Razorpay Validate & Test Webhooks](https://razorpay.com/docs/webhooks/validate-test/)
- [Razorpay Create Order API](https://razorpay.com/docs/api/orders/create/)
- [Razorpay Node.js Integration Steps](https://razorpay.com/docs/payments/server-integration/nodejs/integration-steps/)
- [Razorpay Integration with Next.js App Router — akkhil.dev](https://www.akkhil.dev/blogs/razorpay-integration-with-nextjs)
- [Supabase Pause Prevention — GitHub travisvn](https://github.com/travisvn/supabase-pause-prevention)
- [GitHub Actions Supabase Pause Prevention — DEV Community](https://dev.to/jps27cse/how-to-prevent-your-supabase-project-database-from-being-paused-using-github-actions-3hel)
- [Supabase Service Role Key with Next.js — adrianmurage.com](https://adrianmurage.com/posts/supabase-service-role-secret-key/)
- [Row Level Security — Supabase Docs](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Next.js Route Groups — File-system conventions](https://nextjs.org/docs/app/api-reference/file-conventions/route-groups)
- [Protecting Routes with Supabase Auth — Medium](https://medium.com/@chaitanya99j/protecting-routes-in-next-js-with-supabase-authentication-741634cc5019)
- [Supabase Performance Tuning](https://supabase.com/docs/guides/platform/performance)
- [Next.js Shadcn Dashboard Starter](https://github.com/Kiranism/next-shadcn-dashboard-starter)
