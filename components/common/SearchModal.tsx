"use client";

import { useEffect, useRef } from "react";
import SearchBar from "@/components/common/SearchBar";
import "@/styles/components/search.css";

interface SearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

/** Selectors for all naturally focusable elements. */
const FOCUSABLE_SELECTORS =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export default function SearchModal({ isOpen, onClose }: SearchModalProps) {
  const overlayRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<Element | null>(null);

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

  /* On open: capture trigger element, move focus to first focusable element inside modal */
  useEffect(() => {
    if (isOpen) {
      triggerRef.current = document.activeElement;
      const timer = setTimeout(() => {
        const first = boxRef.current?.querySelector<HTMLElement>(FOCUSABLE_SELECTORS);
        first?.focus();
      }, 50);
      return () => clearTimeout(timer);
    } else {
      // Restore focus to the element that triggered the modal
      if (triggerRef.current instanceof HTMLElement) {
        triggerRef.current.focus();
      }
    }
  }, [isOpen]);

  /* Close on Escape key + focus trap */
  useEffect(() => {
    if (!isOpen) return;

    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key !== "Tab") return;

      const box = boxRef.current;
      if (!box) return;

      const focusable = Array.from(
        box.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTORS)
      ).filter(
        (el) => !el.closest("[aria-hidden='true']") && el.offsetParent !== null
      );

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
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
