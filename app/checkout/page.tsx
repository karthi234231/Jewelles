'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useCart } from '@/context/CartContext';
import '@/styles/checkout.css';

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => { open(): void };
  }
}

interface CustomerForm {
  name: string;
  email: string;
  phone: string;
  line1: string;
  city: string;
  state: string;
  pincode: string;
}

export default function CheckoutPage() {
  const { cartItems, clearCart } = useCart();
  const router = useRouter();

  const [isLoaded, setIsLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successOrderId, setSuccessOrderId] = useState<string | null>(null);

  const [form, setForm] = useState<CustomerForm>({
    name: '',
    email: '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    pincode: '',
  });

  // Mark hydration complete so we can evaluate cart
  useEffect(() => {
    setIsLoaded(true);
  }, []);

  // Redirect to cart if empty after hydration
  useEffect(() => {
    if (isLoaded && cartItems.length === 0 && !successOrderId) {
      router.replace('/cart');
    }
  }, [isLoaded, cartItems, router, successOrderId]);

  // Price calculations
  const subtotal = cartItems.reduce((s, i) => s + i.price * i.qty, 0);
  const giftWrap = cartItems.reduce((s, i) => (i.giftWrap ? s + 50 * i.qty : s), 0);
  const tax = Math.round((subtotal + giftWrap) * 0.05);
  const shipping = subtotal >= 999 ? 0 : 50;
  const total = subtotal + giftWrap + tax + shipping;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (errorMsg) setErrorMsg('');
  };

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window.Razorpay !== 'undefined') {
        resolve(true);
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg('');

    try {
      // Step 1: Create Razorpay order via our API
      const res = await fetch('/api/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cartItems,
          customer: {
            name: form.name,
            email: form.email,
            phone: form.phone,
          },
          address: {
            line1: form.line1,
            city: form.city,
            state: form.state,
            pincode: form.pincode,
          },
          totals: {
            subtotalPaise: subtotal * 100,
            giftWrapPaise: giftWrap * 100,
            taxPaise: tax * 100,
            shippingPaise: shipping * 100,
            totalPaise: total * 100,
          },
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data?.message || 'Failed to create order. Please try again.');
      }

      const { razorpay_order_id, amount, key_id, order_id } = await res.json();

      // Step 2: Load Razorpay script
      const loaded = await loadRazorpayScript();
      if (!loaded) {
        throw new Error('Could not load Razorpay. Check your internet connection.');
      }

      // Step 3: Open Razorpay checkout modal
      const rzp = new window.Razorpay({
        key: key_id,
        amount,
        currency: 'INR',
        order_id: razorpay_order_id,
        name: 'Jewelles',
        description: 'Jewelry Purchase',
        prefill: {
          name: form.name,
          email: form.email,
          contact: form.phone,
        },
        theme: { color: '#832729' },
        handler: (_response: Record<string, unknown>) => {
          // Payment successful
          localStorage.removeItem('joje_cart');
          clearCart();
          setSuccessOrderId(order_id as string);
          setLoading(false);
        },
        modal: {
          ondismiss: () => {
            setLoading(false);
          },
        },
      });

      rzp.open();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Something went wrong. Please try again.';
      setErrorMsg(message);
      setLoading(false);
    }
  };

  // Show nothing during initial hydration to avoid flash before redirect
  if (!isLoaded) return null;

  // Success screen
  if (successOrderId) {
    return (
      <div className="checkout-page">
        <div className="checkout-success">
          <div className="checkout-success-icon">✓</div>
          <h1 className="checkout-success-title">Order Placed!</h1>
          <p className="checkout-success-sub">Order ID: #{successOrderId}</p>
          <p className="checkout-success-sub" style={{ marginTop: '6px' }}>
            We&apos;ll contact you shortly on WhatsApp with your order details.
          </p>
          <div style={{ display: 'flex', gap: '12px', marginTop: '28px', flexWrap: 'wrap', justifyContent: 'center' }}>
            <Link
              href={`/track-order?id=${successOrderId}`}
              style={{
                display: 'inline-block',
                padding: '12px 28px',
                background: '#832729',
                color: '#fff',
                borderRadius: '10px',
                fontWeight: 700,
                fontSize: '15px',
                textDecoration: 'none',
              }}
            >
              Track Order
            </Link>
            <Link
              href="/"
              style={{
                display: 'inline-block',
                padding: '12px 28px',
                background: '#fff',
                color: '#832729',
                borderRadius: '10px',
                fontWeight: 700,
                fontSize: '15px',
                textDecoration: 'none',
                border: '1.5px solid #832729',
              }}
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      {/* Back link */}
      <Link href="/cart" className="checkout-back">
        ← Back to Cart
      </Link>

      <h1 className="checkout-title">Checkout</h1>

      <div className="checkout-layout">
        {/* LEFT — Customer details form */}
        <section className="checkout-form-section">
          <p className="checkout-section-title">Delivery Details</p>

          <form className="checkout-form" onSubmit={handleSubmit} noValidate>
            {/* Full Name */}
            <div className="checkout-field">
              <label className="checkout-label" htmlFor="name">
                Full Name
              </label>
              <input
                className="checkout-input"
                id="name"
                name="name"
                type="text"
                placeholder="Priya Sharma"
                value={form.name}
                onChange={handleChange}
                required
                autoComplete="name"
              />
            </div>

            {/* Email */}
            <div className="checkout-field">
              <label className="checkout-label" htmlFor="email">
                Email Address
              </label>
              <input
                className="checkout-input"
                id="email"
                name="email"
                type="email"
                placeholder="priya@example.com"
                value={form.email}
                onChange={handleChange}
                required
                autoComplete="email"
              />
            </div>

            {/* Phone */}
            <div className="checkout-field">
              <label className="checkout-label" htmlFor="phone">
                Phone Number
              </label>
              <input
                className="checkout-input"
                id="phone"
                name="phone"
                type="tel"
                placeholder="9876543210"
                pattern="[6-9][0-9]{9}"
                value={form.phone}
                onChange={handleChange}
                required
                autoComplete="tel"
                maxLength={10}
              />
            </div>

            {/* Address Line 1 */}
            <div className="checkout-field">
              <label className="checkout-label" htmlFor="line1">
                Address
              </label>
              <input
                className="checkout-input"
                id="line1"
                name="line1"
                type="text"
                placeholder="Flat / House no., Street, Area"
                value={form.line1}
                onChange={handleChange}
                required
                autoComplete="street-address"
              />
            </div>

            {/* City / State / Pincode on one row */}
            <div className="checkout-row">
              <div className="checkout-field" style={{ flex: 1 }}>
                <label className="checkout-label" htmlFor="city">
                  City
                </label>
                <input
                  className="checkout-input"
                  id="city"
                  name="city"
                  type="text"
                  placeholder="Mumbai"
                  value={form.city}
                  onChange={handleChange}
                  required
                  autoComplete="address-level2"
                />
              </div>

              <div className="checkout-field" style={{ flex: 1 }}>
                <label className="checkout-label" htmlFor="state">
                  State
                </label>
                <input
                  className="checkout-input"
                  id="state"
                  name="state"
                  type="text"
                  placeholder="Maharashtra"
                  value={form.state}
                  onChange={handleChange}
                  required
                  autoComplete="address-level1"
                />
              </div>

              <div className="checkout-field" style={{ flex: '0 0 110px' }}>
                <label className="checkout-label" htmlFor="pincode">
                  Pincode
                </label>
                <input
                  className="checkout-input"
                  id="pincode"
                  name="pincode"
                  type="text"
                  placeholder="400001"
                  pattern="[0-9]{6}"
                  value={form.pincode}
                  onChange={handleChange}
                  required
                  autoComplete="postal-code"
                  maxLength={6}
                />
              </div>
            </div>

            {/* Error message */}
            {errorMsg && <div className="checkout-error">{errorMsg}</div>}

            {/* Submit */}
            <button
              type="submit"
              className="checkout-pay-btn"
              disabled={loading}
            >
              {loading ? 'Processing…' : `Pay ₹${total.toLocaleString('en-IN')} with Razorpay`}
            </button>
          </form>
        </section>

        {/* RIGHT — Order summary */}
        <aside className="checkout-summary-section">
          <p className="checkout-section-title">Order Summary</p>

          <div className="checkout-summary-card">
            {/* Items list */}
            <ul className="checkout-items">
              {cartItems.map((item) => (
                <li key={item.id} className="checkout-item">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={item.image} alt={item.name} className="checkout-item-img" />
                  <div className="checkout-item-info">
                    <div style={{ fontWeight: 600, color: '#222' }}>{item.name}</div>
                    {item.subtitle && (
                      <div style={{ color: '#888', marginTop: '2px' }}>{item.subtitle}</div>
                    )}
                    <div style={{ color: '#888', marginTop: '2px' }}>Qty: {item.qty}</div>
                    {item.giftWrap && (
                      <div style={{ color: '#832729', marginTop: '2px', fontSize: '12px' }}>
                        + Gift Wrap
                      </div>
                    )}
                  </div>
                  <div className="checkout-item-price">
                    ₹{(item.price * item.qty).toLocaleString('en-IN')}
                  </div>
                </li>
              ))}
            </ul>

            {/* Price breakdown */}
            <div className="checkout-totals">
              <div className="checkout-total-row">
                <span>Subtotal</span>
                <span>₹{subtotal.toLocaleString('en-IN')}</span>
              </div>

              {giftWrap > 0 && (
                <div className="checkout-total-row">
                  <span>Gift Wrap</span>
                  <span>₹{giftWrap.toLocaleString('en-IN')}</span>
                </div>
              )}

              <div className="checkout-total-row">
                <span>GST (5%)</span>
                <span>₹{tax.toLocaleString('en-IN')}</span>
              </div>

              <div className="checkout-total-row">
                <span>Shipping</span>
                <span>
                  {shipping === 0 ? (
                    <span style={{ color: '#16a34a', fontWeight: 600 }}>Free</span>
                  ) : (
                    `₹${shipping}`
                  )}
                </span>
              </div>

              <div className="checkout-grand-total">
                <span>Total</span>
                <span>₹{total.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
