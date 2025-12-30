"use client";

import "@/styles/popup.module.css";
import { useState, useEffect } from "react";
import styles from "@/styles/popup.module.css";

interface LoginPopupProps {
    open: boolean;
    onClose: () => void;
}

export default function LoginPopup({ open, onClose }: LoginPopupProps) {
    const [mobile, setMobile] = useState("");
    const [otp, setOtp] = useState("");
    const [step, setStep] = useState<"phone" | "otp">("phone");

    useEffect(() => {
        document.body.style.overflow = open ? "hidden" : "auto";
    }, [open]);

    const sendOtp = () => {
        if (mobile.length !== 10) return alert("Enter a valid mobile number");
        setStep("otp");
    };

    const verifyOtp = () => {
        if (otp.length !== 6) return alert("Enter a valid OTP");
        alert("Login Successful");
        onClose();
    };

    if (!open) return null;

    return (
        <div className={styles.popupWrapper}>
            {/* Overlay */}
            <div className={styles.overlay} onClick={onClose}></div>

            {/* Modal */}
            <main className={styles.modal}>
                {/* Close Button */}
                <button className={styles.closeButton} onClick={onClose}>
                    <span className="material-icons-outlined">close</span>
                </button>

                {/* Tabs */}
                <div className={styles.tabs}>
                    <button className={styles.tabActive}>Login/Sign Up</button>
                    <button className={styles.tabInactive}>Guest User</button>
                </div>

                {/* Content */}
                <div className={styles.content}>
                    <p className={styles.description}>
                        Login/Sign Up Using Mobile Number & Get 500 Off*
                    </p>

                    <form className={styles.form}>
                        {step === "phone" && (
                            <div className={styles.phoneContainer}>
                                {/* Country Code */}
                                <div className={styles.codeContainer}>
                                    <label className={styles.codeLabel}>Code</label>
                                    <select className={styles.codeSelect}>
                                        <option value="+91">+91</option>

                                    </select>
                                    <span className={styles.expandIcon}>expand_more</span>
                                </div>

                                {/* Mobile Input */}
                                <div className={styles.mobileContainer}>
                                    <label className={styles.mobileLabel}>
                                        Enter your Mobile Number
                                    </label>
                                    <input
                                        type="tel"
                                        placeholder="Enter OTP"
                                        value={otp || ""}  // <- make sure it's never undefined
                                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                                    />

                                    <p className={styles.mobileError}>Enter Mobile Number!</p>
                                </div>
                            </div>
                        )}

                        {step === "otp" && (
                            <div className={styles.otpContainer}>
                                <input
                                    type="tel"
                                    placeholder="Enter OTP"
                                    value={otp}
                                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                                />
                            </div>
                        )}

                        {/* Remember Me */}
                        {step === "phone" && (
                            <div className={styles.rememberContainer}>
                                <input
                                    type="checkbox"
                                    defaultChecked
                                    className={styles.rememberInput}
                                />
                                <label className={styles.rememberLabel}>Remember Me</label>
                            </div>
                        )}

                        {/* Terms */}
                        <p className={styles.terms}>
                            By continuing, I agree to{" "}
                            <a href="#">Terms of Use</a> & <a href="#">Privacy Policy</a>
                        </p>

                        <button
                            type="button"
                            onClick={step === "phone" ? sendOtp : verifyOtp}
                            className={styles.submitBtn}
                        >
                            {step === "phone" ? "Request OTP" : "Verify OTP"}
                        </button>
                    </form>
                </div>
            </main>
        </div>
    );
}
