"use client";

import { useState, useEffect } from "react";
import { RecaptchaVerifier, signInWithPhoneNumber } from "firebase/auth";
import { auth } from "@/lib/firebase";
import "@/styles/popup.css";

declare global {
    interface Window {
        recaptchaVerifier: any;
        confirmationResult: any;
    }
}

interface LoginPopupProps {
    open: boolean;
    onClose: () => void;
}

export default function LoginPopup({ open, onClose }: LoginPopupProps) {
    const [mobile, setMobile] = useState("");
    const [otp, setOtp] = useState("");
    const [step, setStep] = useState<"phone" | "otp">("phone");
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        document.body.style.overflow = open ? "hidden" : "auto";
    }, [open]);

    const setupRecaptcha = () => {
        if (!window.recaptchaVerifier) {
            window.recaptchaVerifier = new RecaptchaVerifier(auth, "recaptcha-container", {
                size: "invisible",
            });
        }
    };

    const sendOtp = async () => {
        if (mobile.length !== 10) return alert("Enter a valid mobile number");
        setLoading(true);
        setupRecaptcha();

        try {
            window.confirmationResult = await signInWithPhoneNumber(
                auth,
                `+91${mobile}`,
                window.recaptchaVerifier
            );
            setStep("otp");
        } catch {
            alert("Failed to send OTP");
        }
        setLoading(false);
    };

    const verifyOtp = async () => {
        if (otp.length !== 6) return alert("Enter a valid OTP");
        setLoading(true);

        try {
            const result = await window.confirmationResult.confirm(otp);
            console.log("User:", result.user);
            localStorage.setItem("auth_done", "true");
            alert("Login Successful");
            onClose();
        } catch {
            alert("Invalid OTP");
        }
        setLoading(false);
    };

    if (!open) return null;

    return (
        <div className="login-popup">
            <div className="popup-overlay" onClick={onClose}></div>

            <div className="popup-card">
                <div id="recaptcha-container"></div>
                <button className="close-btn" onClick={onClose}>✕</button>

                <div className="popup-top">
                    <div className="icon-circle">
                        <div className="dotted-spin"></div>
                        <img
                            alt="Gift icon"
                            className="gift-icon"
                            src="https://lh3.googleusercontent.com/aida-public/AB6AXuCEP2CrVUWGm4Z7X8elm87AioqFxBb6JzJ27npv49Any0jwzwqNTyYJsEzWU5WaipSCLnIs-mz00yVHUy896ftqpGtBPIGvtN3CimZMv457q7ek88qhAflJ0NJRTrHUqRBGCOqY_5GeJe8rqLLEur5LBVHVl61kS8KGoqpb-W1AS3Vn-L9VOWs9ZUI4hdYt9Zm80Tav2W2O1VyCng-Q3s8zZRSVSa5dcRxejFfAtSoS2jgtj9C6s5vF6C9JkDkDbkOXVBYazmPoqA"
                        />
                    </div>
                    <p className="sub-text">On your first order</p>
                    <h2>Get ₹500 off</h2>
                </div>

                <div className="popup-form">
                    {step === "phone" && (
                        <>
                            <input
                                type="tel"
                                placeholder="Enter mobile number"
                                value={mobile}
                                onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))}
                            />
                            <button onClick={sendOtp} disabled={loading}>
                                {loading ? "Sending..." : "Request OTP"}
                            </button>
                        </>
                    )}
                    {step === "otp" && (
                        <>
                            <input
                                type="tel"
                                placeholder="Enter OTP"
                                value={otp}
                                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                            />
                            <button onClick={verifyOtp} disabled={loading}>
                                {loading ? "Verifying..." : "Verify OTP"}
                            </button>
                        </>
                    )}
                </div>

                <p className="terms-text">
                    By continuing, I agree to <a href="#">Terms of Use</a> &amp; <a href="#">Privacy Policy</a>
                </p>
            </div>
        </div>
    );
}
