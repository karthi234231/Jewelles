"use client";

import { useState, useCallback, useRef, KeyboardEvent } from "react";
import styles from "@/styles/product/PincodeChecker.module.css";

interface PincodeCheckerProps {
  productId: string;
}

interface DeliveryResult {
  available: boolean;
  days?: number;
  label?: string;
  message?: string;
  error?: string;
}

type CheckState = "idle" | "loading" | "success" | "error";

const PINCODE_REGEX = /^\d{6}$/;

export default function PincodeChecker({ productId: _productId }: PincodeCheckerProps) {
  const [pincode, setPincode] = useState("");
  const [checkedPin, setCheckedPin] = useState<string | null>(null);
  const [result, setResult] = useState<DeliveryResult | null>(null);
  const [status, setStatus] = useState<CheckState>("idle");
  const inputRef = useRef<HTMLInputElement>(null);

  const isLocal = result?.available && result.days === 0;
  const isValid6 = PINCODE_REGEX.test(pincode);

  const doCheck = useCallback(async (pin: string) => {
    if (!PINCODE_REGEX.test(pin)) {
      setResult({ available: false, error: "Please enter a valid 6-digit pincode." });
      setStatus("error");
      return;
    }

    // Return cached result if pincode hasn't changed
    if (pin === checkedPin && result !== null) return;

    setStatus("loading");
    try {
      const res = await fetch(
        `/api/delivery/check?pincode=${encodeURIComponent(pin)}`,
        { cache: "no-store" }
      );
      const data: DeliveryResult = await res.json();
      if (!res.ok || !data.available) {
        setResult({ available: false, error: data.error ?? "Could not check delivery. Please try again." });
        setStatus("error");
      } else {
        setResult(data);
        setCheckedPin(pin);
        setStatus("success");
      }
    } catch {
      setResult({ available: false, error: "Network error. Please check your connection." });
      setStatus("error");
    }
  }, [checkedPin, result]);

  const handleCheck = useCallback(() => {
    doCheck(pincode);
  }, [doCheck, pincode]);

  const handleKeyDown = useCallback((e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") doCheck(pincode);
  }, [doCheck, pincode]);

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    // Sanitize: only digits, max 6
    const sanitized = e.target.value.replace(/\D/g, "").slice(0, 6);
    setPincode(sanitized);
    // Clear result when user types a different pin
    if (sanitized !== checkedPin) {
      setResult(null);
      setStatus("idle");
    }
  }, [checkedPin]);

  const handleReset = useCallback(() => {
    setPincode("");
    setCheckedPin(null);
    setResult(null);
    setStatus("idle");
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  return (
    <div className={styles.wrapper} aria-label="Delivery pincode checker">
      <p className={styles.label}>
        <span className={styles.labelIcon} aria-hidden="true">&#128230;</span>
        Check Delivery Availability
      </p>

      <div className={styles.row}>
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          pattern="\d{6}"
          maxLength={6}
          value={pincode}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder="Enter 6-digit pincode"
          aria-label="Pincode"
          className={`${styles.input} ${
            status === "error"
              ? styles.hasError
              : status === "success"
              ? styles.hasSuccess
              : ""
          }`}
          disabled={status === "loading"}
          autoComplete="postal-code"
        />
        <button
          className={styles.checkBtn}
          onClick={handleCheck}
          disabled={status === "loading" || !isValid6}
          aria-label="Check delivery"
        >
          {status === "loading" ? (
            <>
              <span className={styles.spinner} aria-hidden="true" />
              Checking
            </>
          ) : (
            "Check"
          )}
        </button>
      </div>

      {result && status !== "loading" && (
        <div
          className={`${styles.result} ${
            !result.available
              ? styles.resultError
              : isLocal
              ? styles.resultLocal
              : styles.resultSuccess
          }`}
          role="status"
          aria-live="polite"
        >
          {result.available ? (
            <>
              <span className={styles.resultDays}>
                <span className={styles.resultIcon} aria-hidden="true">
                  {isLocal ? "⚡" : "🚚"}
                </span>
                {result.label
                  ? isLocal
                    ? "Same-day delivery available (Visakhapatnam area)"
                    : `Estimated delivery in ${result.label}`
                  : "Delivery available"}
              </span>
              {result.message && (
                <span className={styles.resultMessage}>{result.message}</span>
              )}
              <button
                className={styles.changeLink}
                onClick={handleReset}
                type="button"
              >
                Change pincode
              </button>
            </>
          ) : (
            <>
              <span className={styles.resultDays}>
                <span className={styles.resultIcon} aria-hidden="true">&#9888;&#65039;</span>
                {result.error ?? "Unable to deliver to this pincode."}
              </span>
              <button
                className={styles.changeLink}
                onClick={handleReset}
                type="button"
              >
                Try another pincode
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
