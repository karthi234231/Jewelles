"use client";

import { useState } from "react";
import "@/styles/cart/coupon.css";

const COUPONS: Record<string, { discount: number; type: "percent" | "flat"; label: string }> = {
  WELCOME10: { discount: 10, type: "percent", label: "10% off" },
  DIWALI20: { discount: 20, type: "percent", label: "20% off" },
  FLAT100: { discount: 100, type: "flat", label: "₹100 off" },
  JOJEWELLS: { discount: 15, type: "percent", label: "15% off" },
};

interface CouponInputProps {
  subtotal: number;
  onApply: (code: string, discountAmount: number) => void;
  appliedCode: string | null;
  appliedDiscount: number;
  onRemove: () => void;
}

export default function CouponInput({
  subtotal,
  onApply,
  appliedCode,
  appliedDiscount,
  onRemove,
}: CouponInputProps) {
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleApply = () => {
    const code = inputValue.trim().toUpperCase();
    setError("");
    setSuccess("");

    if (!code) {
      setError("Please enter a coupon code.");
      return;
    }

    const coupon = COUPONS[code];
    if (!coupon) {
      setError("Invalid coupon code.");
      return;
    }

    const discountAmount =
      coupon.type === "percent"
        ? Math.round((subtotal * coupon.discount) / 100)
        : coupon.discount;

    setSuccess(`${code} applied! ${coupon.label}`);
    setInputValue("");
    onApply(code, discountAmount);
  };

  const handleRemove = () => {
    setSuccess("");
    setError("");
    setInputValue("");
    onRemove();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handleApply();
  };

  return (
    <div className="coupon-wrapper">
      <p className="coupon-label">🏷️ Apply Coupon</p>

      {appliedCode ? (
        <div className="coupon-code-pill">
          <span className="coupon-code-text">
            ✅ {appliedCode} — ₹{appliedDiscount} off
          </span>
          <button className="coupon-remove" onClick={handleRemove} aria-label="Remove coupon">
            ✕
          </button>
        </div>
      ) : (
        <>
          <div className="coupon-row">
            <input
              className="coupon-input"
              type="text"
              placeholder="Enter coupon code"
              value={inputValue}
              onChange={(e) => {
                setInputValue(e.target.value);
                setError("");
                setSuccess("");
              }}
              onKeyDown={handleKeyDown}
            />
            <button className="coupon-apply" onClick={handleApply}>
              Apply
            </button>
          </div>

          {success && (
            <div className="coupon-success">
              <span>✔</span>
              <span>{success}</span>
            </div>
          )}

          {error && <p className="coupon-error">{error}</p>}
        </>
      )}
    </div>
  );
}
