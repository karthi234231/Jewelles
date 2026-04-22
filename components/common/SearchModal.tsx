"use client";

import { useEffect, useRef } from "react";
import SearchBar from "@/components/common/SearchBar";
import "@/styles/components/search.css";

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SearchModal({ isOpen, onClose }: SearchModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  /* Prevent body scroll while modal is open */
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  /* Close on Escape key */
  useEffect(() => {
    if (!isOpen) return;

    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [isOpen, onClose]);

  /* Close on click outside the modal box */
  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (
      overlayRef.current &&
      boxRef.current &&
      e.target === overlayRef.current
    ) {
      onClose();
    }
  }

  if (!isOpen) return null;

  return (
    <div
      className="search-modal-overlay"
      ref={overlayRef}
      onClick={handleOverlayClick}
      role="dialog"
      aria-modal="true"
      aria-label="Search products"
    >
      <div className="search-modal-box" ref={boxRef}>
        {/* Close button */}
        <button
          className="search-modal-close"
          onClick={onClose}
          aria-label="Close search"
          type="button"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>

        {/* Embedded SearchBar */}
        <SearchBar autoFocus={true} onClose={onClose} />
      </div>
    </div>
  );
}
