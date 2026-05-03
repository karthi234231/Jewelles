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

  useEffect(() => { setIsLoaded(true); }, []);

  useEffect(() => {
    if (isLoaded && cartItems.length === 0 && !successOrderId) {
      router.replace('/cart');
    }
  }, [isLoaded, cartItems, router, successOrderId]);

  const subtotal = cartItems.reduce((s, i) => s + i.price * i.qty, 0);
  const giftWrap = cartItems.reduce((s, i) => (i.giftWrap ? s + 50 * i.qty : s), 0);
  const tax = Math.round((subtotal + giftWrap) * 0.05);
  const shipping = subtotal >= 999 ? 0 : 50;
  const total = subtotal + giftWrap + tax + shipping;
  const totalQty = cartItems.reduce((s, i) => s + i.qty, 0);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    if (errorMsg) setErrorMsg('');
  };

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window.Razorpay !== 'undefined') { resolve(true); return; }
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
      const res = await fetch('/api/checkout/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: cartItems,
          customer: { name: form.name, email: form.email, phone: form.phone },
          address: { line1: form.line1, city: form.city, state: form.state, pincode: form.pincode },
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
        throw new Error(data?.error || data?.message || 'Failed to create order. Please try again.');
      }

      const { razorpay_order_id, amount, key_id, order_id } = await res.json();

      const loaded = await loadRazorpayScript();
      if (!loaded) throw new Error('Could not load payment gateway. Please check your connection.');

      const rzp = new window.Razorpay({
        key: key_id,
        amount,
        currency: 'INR',
        order_id: razorpay_order_id,
        name: 'Jewelles',
        description: 'Jewelry Purchase',
        prefill: { name: form.name, email: form.email, contact: form.phone },
        theme: { color: '#832729' },
        handler: (_response: Record<string, unknown>) => {
          localStorage.removeItem('joje_cart');
          clearCart();
          setSuccessOrderId(order_id as string);
          setLoading(false);
        },
        modal: { ondismiss: () => { setLoading(false); } },
      });

      rzp.open();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setLoading(false);
    }
  };

  if (!isLoaded) return null;

  // ── Success screen ──
  if (successOrderId) {
    return (
      <div className="co-page">
        <div className="co-success">
          <div className="co-success-circle">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <h1 className="co-success-title">Order Placed!</h1>
          <p className="co-success-id">Order #{successOrderId}</p>
          <p className="co-success-msg">
            Thank you for your purchase! We&apos;ll send confirmation to your email and reach out on WhatsApp with updates.
          </p>
          <div className="co-success-actions">
            <Link href={`/track-order?id=${successOrderId}`} className="co-success-primary">
              Track My Order
            </Link>
            <Link href="/" className="co-success-outline">
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── Checkout form ──
  return (
    <div className="co-page">
      {/* Header row */}
      <div className="co-header-row">
        <Link href="/cart" className="co-back">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Cart
        </Link>
        <span className="co-page-title">Checkout</span>
        <span className="co-secure-tag">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          Secure Checkout
        </span>
      </div>

      <form className="co-layout" onSubmit={handleSubmit} noValidate>
        {/* ── LEFT column ── */}
        <div className="co-form-col">

          {/* Card 1: Contact */}
          <div className="co-card">
            <div className="co-card-header">
              <span className="co-step">1</span>
              <h2 className="co-card-title">Contact Information</h2>
            </div>
            <div className="co-fields">
              <div className="co-field">
                <label className="co-label" htmlFor="name">Full Name</label>
                <input className="co-input" id="name" name="name" type="text" placeholder="Priya Sharma" value={form.name} onChange={handleChange} required autoComplete="name" />
              </div>
              <div className="co-field-row">
                <div className="co-field">
                  <label className="co-label" htmlFor="email">Email Address</label>
                  <input className="co-input" id="email" name="email" type="email" placeholder="priya@example.com" value={form.email} onChange={handleChange} required autoComplete="email" />
                </div>
                <div className="co-field">
                  <label className="co-label" htmlFor="phone">Phone Number</label>
                  <input className="co-input" id="phone" name="phone" type="tel" placeholder="9876543210" pattern="[6-9][0-9]{9}" value={form.phone} onChange={handleChange} required autoComplete="tel" maxLength={10} />
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Address */}
          <div className="co-card">
            <div className="co-card-header">
              <span className="co-step">2</span>
              <h2 className="co-card-title">Delivery Address</h2>
            </div>
            <div className="co-fields">
              <div className="co-field">
                <label className="co-label" htmlFor="line1">Street Address</label>
                <input className="co-input" id="line1" name="line1" type="text" placeholder="Flat / House no., Street, Area, Landmark" value={form.line1} onChange={handleChange} required autoComplete="street-address" />
              </div>
              <div className="co-field-row">
                <div className="co-field">
                  <label className="co-label" htmlFor="city">City</label>
                  <input className="co-input" id="city" name="city" type="text" placeholder="Mumbai" value={form.city} onChange={handleChange} required autoComplete="address-level2" />
                </div>
                <div className="co-field">
                  <label className="co-label" htmlFor="state">State</label>
                  <input className="co-input" id="state" name="state" type="text" placeholder="Maharashtra" value={form.state} onChange={handleChange} required autoComplete="address-level1" />
                </div>
                <div className="co-field co-field-pin">
                  <label className="co-label" htmlFor="pincode">Pincode</label>
                  <input className="co-input" id="pincode" name="pincode" type="text" placeholder="400001" pattern="[0-9]{6}" value={form.pincode} onChange={handleChange} required autoComplete="postal-code" maxLength={6} />
                </div>
              </div>
            </div>
          </div>

          {/* Card 3: Payment */}
          <div className="co-card">
            <div className="co-card-header">
              <span className="co-step">3</span>
              <h2 className="co-card-title">Payment</h2>
            </div>

            <div className="co-pay-methods">
              <div className="co-pay-method-item">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#832729" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="1" y="4" width="22" height="16" rx="2" ry="2" /><line x1="1" y1="10" x2="23" y2="10" />
                </svg>
                <div>
                  <div className="co-pay-method-name">UPI · Cards · Net Banking · Wallets</div>
                  <div className="co-pay-method-sub">All major Indian payment methods accepted</div>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div className="co-error">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
                  <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
                {errorMsg}
              </div>
            )}

            <button type="submit" className="co-pay-btn" disabled={loading}>
              {loading ? (
                <span className="co-btn-inner">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="co-spin">
                    <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
                  </svg>
                  Processing…
                </span>
              ) : (
                <span className="co-btn-inner">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  Pay ₹{total.toLocaleString('en-IN')} Securely
                </span>
              )}
            </button>

            <div className="co-trust-row">
              <span className="co-trust-item">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
                SSL Encrypted
              </span>
              <span className="co-trust-sep">·</span>
              <span className="co-trust-item">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                100% Secure
              </span>
              <span className="co-trust-sep">·</span>
              <span className="co-trust-item">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 .49-3.1" />
                </svg>
                Easy Returns
              </span>
            </div>
          </div>

        </div>

        {/* ── RIGHT column — Order Summary ── */}
        <aside className="co-summary-col">
          <div className="co-summary-card">
            <div className="co-summary-head">
              <h2 className="co-summary-title">Order Summary</h2>
              <span className="co-summary-count">{totalQty} item{totalQty !== 1 ? 's' : ''}</span>
            </div>

            <ul className="co-items">
              {cartItems.map((item) => (
                <li key={item.id} className="co-item">
                  <div className="co-item-img-wrap">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={item.image} alt={item.name} className="co-item-img" />
                    <span className="co-item-badge">{item.qty}</span>
                  </div>
                  <div className="co-item-info">
                    <p className="co-item-name">{item.name}</p>
                    {item.subtitle && <p className="co-item-sub">{item.subtitle}</p>}
                    {item.giftWrap && <p className="co-item-giftwrap">+ Gift Wrap ₹{50 * item.qty}</p>}
                  </div>
                  <span className="co-item-price">₹{(item.price * item.qty).toLocaleString('en-IN')}</span>
                </li>
              ))}
            </ul>

            <div className="co-divider" />

            <div className="co-totals">
              <div className="co-total-row">
                <span>Subtotal</span>
                <span>₹{subtotal.toLocaleString('en-IN')}</span>
              </div>
              {giftWrap > 0 && (
                <div className="co-total-row">
                  <span>Gift Wrap</span>
                  <span>₹{giftWrap.toLocaleString('en-IN')}</span>
                </div>
              )}
              <div className="co-total-row">
                <span>GST (5%)</span>
                <span>₹{tax.toLocaleString('en-IN')}</span>
              </div>
              <div className="co-total-row">
                <span>Shipping</span>
                <span className={shipping === 0 ? 'co-free' : ''}>
                  {shipping === 0 ? 'FREE' : `₹${shipping}`}
                </span>
              </div>
            </div>

            <div className="co-divider" />

            <div className="co-grand-total">
              <span>Total</span>
              <span>₹{total.toLocaleString('en-IN')}</span>
            </div>

            {shipping === 0 ? (
              <div className="co-free-ship-badge">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                You qualify for free shipping!
              </div>
            ) : (
              <p className="co-ship-note">Add ₹{(999 - subtotal).toLocaleString('en-IN')} more for free shipping</p>
            )}
          </div>
        </aside>
      </form>
    </div>
  );
}
