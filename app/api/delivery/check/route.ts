import { NextRequest, NextResponse } from "next/server";

/* ─── Types ──────────────────────────────────────────────────────────────── */

interface DeliverySuccess {
  available: true;
  days: number;
  label: string;
  message: string;
}

interface DeliveryError {
  available: false;
  error: string;
}

type DeliveryResponse = DeliverySuccess | DeliveryError;

/* ─── Rate limiting (in-memory, per IP, 60-second window, max 10 req) ───── */

interface RateLimitEntry {
  count: number;
  windowStart: number;
}

const rateLimitMap = new Map<string, RateLimitEntry>();
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 60_000;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(ip);

  if (!entry || now - entry.windowStart > RATE_LIMIT_WINDOW_MS) {
    rateLimitMap.set(ip, { count: 1, windowStart: now });
    return false;
  }

  if (entry.count >= RATE_LIMIT_MAX) return true;

  entry.count += 1;
  return false;
}

/* ─── Local pincodes (Visakhapatnam area) ───────────────────────────────── */

const LOCAL_PINCODES = new Set(["530001", "530002", "530003", "530004", "530005", "530006", "530007", "530008", "530016", "530017"]);

/* ─── Route handler ──────────────────────────────────────────────────────── */

export async function GET(request: NextRequest): Promise<NextResponse<DeliveryResponse>> {
  // Resolve client IP
  const forwarded = request.headers.get("x-forwarded-for");
  const ip = forwarded ? forwarded.split(",")[0].trim() : "unknown";

  // Rate limit
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { available: false, error: "Too many requests. Please try again in a minute." },
      { status: 429 }
    );
  }

  // Extract & sanitize pincode param
  const raw = request.nextUrl.searchParams.get("pincode") ?? "";
  const pincode = raw.trim().replace(/\D/g, ""); // strip non-digits

  // Validate: exactly 6 numeric digits
  if (!/^\d{6}$/.test(pincode)) {
    return NextResponse.json(
      { available: false, error: "Invalid pincode" },
      { status: 400 }
    );
  }

  // ── Local (Visakhapatnam) ──
  if (LOCAL_PINCODES.has(pincode)) {
    return NextResponse.json({
      available: true,
      days: 0,
      label: "Same-day delivery",
      message: "Order by 6 PM today for delivery today!",
    });
  }

  // ── Andhra Pradesh (starts with 5) ──
  if (pincode.startsWith("5")) {
    return NextResponse.json({
      available: true,
      days: 2,
      label: "2\u20133 days",
      message: "Fast delivery across Andhra Pradesh",
    });
  }

  // ── All other Indian pincodes ──
  return NextResponse.json({
    available: true,
    days: 5,
    label: "3\u20135 business days",
    message: "Free delivery on orders above \u20b9999",
  });
}
