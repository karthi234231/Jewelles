"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import "@/styles/components/size-guide.css";

/* ──────────────────────────────────────────────
   Types
────────────────────────────────────────────── */

export interface SizeGuideProps {
  type?: "ring" | "bangle" | "earring";
  isOpen: boolean;
  onClose: () => void;
}

interface RingSizeRow {
  circumferenceMm: number;
  indianSize: number;
  usSize: number | string;
  diameterMm: number;
}

/* ──────────────────────────────────────────────
   Data
────────────────────────────────────────────── */

const RING_SIZES: RingSizeRow[] = [
  { circumferenceMm: 45.1, indianSize: 1, usSize: 3, diameterMm: 14.4 },
  { circumferenceMm: 47.8, indianSize: 2, usSize: 3.5, diameterMm: 15.2 },
  { circumferenceMm: 50.6, indianSize: 4, usSize: 4.5, diameterMm: 16.1 },
  { circumferenceMm: 53.4, indianSize: 6, usSize: 5.5, diameterMm: 17.0 },
  { circumferenceMm: 56.3, indianSize: 8, usSize: 6.5, diameterMm: 17.9 },
  { circumferenceMm: 59.1, indianSize: 10, usSize: 7.5, diameterMm: 18.8 },
  { circumferenceMm: 62.1, indianSize: 12, usSize: 8.5, diameterMm: 19.8 },
  { circumferenceMm: 65.1, indianSize: 14, usSize: 9.5, diameterMm: 20.7 },
];

const STORAGE_KEY = "joje_ring_size";
const SLIDER_MIN = 45;
const SLIDER_MAX = 65;

/* ──────────────────────────────────────────────
   Helpers
────────────────────────────────────────────── */

/**
 * Return the ring size row whose circumference is closest to `mm`.
 */
function findClosestRow(mm: number): RingSizeRow {
  return RING_SIZES.reduce((prev, curr) =>
    Math.abs(curr.circumferenceMm - mm) < Math.abs(prev.circumferenceMm - mm)
      ? curr
      : prev
  );
}

/** All focusable element selectors for focus-trap. */
const FOCUSABLE_SELECTORS =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/* ──────────────────────────────────────────────
   Sub-components
────────────────────────────────────────────── */

interface RingSizeTableProps {
  highlightedIndianSize: number | null;
}

function RingSizeTable({ highlightedIndianSize }: RingSizeTableProps) {
  return (
    <table className="sg-table" aria-label="Ring size chart">
      <thead>
        <tr>
          <th scope="col">Circumference (mm)</th>
          <th scope="col">Indian Size</th>
          <th scope="col">US Size</th>
          <th scope="col">Diameter (mm)</th>
        </tr>
      </thead>
      <tbody>
        {RING_SIZES.map((row) => {
          const isHighlighted =
            highlightedIndianSize !== null &&
            row.indianSize === highlightedIndianSize;
          return (
            <tr
              key={row.indianSize}
              className={isHighlighted ? "sg-highlighted" : undefined}
              aria-selected={isHighlighted || undefined}
            >
              <td>{row.circumferenceMm.toFixed(1)}</td>
              <td>{row.indianSize}</td>
              <td>{row.usSize}</td>
              <td>{row.diameterMm.toFixed(1)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/* ──────────────────────────────────────────────
   Ring content
────────────────────────────────────────────── */

function RingContent() {
  const [sliderValue, setSliderValue] = useState<number>(53.4); // default: size 6
  const [savedSize, setSavedSize] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState(false);
  const sliderId = useId();

  // Load saved size from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) setSavedSize(stored);
    } catch {
      // localStorage unavailable — ignore
    }
  }, []);

  const closestRow = findClosestRow(sliderValue);

  const handleSliderChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setSliderValue(Number(e.target.value));
    },
    []
  );

  const handleSaveSize = useCallback(() => {
    const sizeLabel = `Indian Size ${closestRow.indianSize}`;
    try {
      localStorage.setItem(STORAGE_KEY, sizeLabel);
      setSavedSize(sizeLabel);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 2500);
    } catch {
      // localStorage unavailable — ignore
    }
  }, [closestRow.indianSize]);

  return (
    <>
      {/* ── Method 1: Coin Method ── */}
      <div className="sg-method">
        <h3 className="sg-method-title">
          <span className="sg-method-badge" aria-hidden="true">
            1
          </span>
          Measure with Paper
          <span className="sg-popular-tag">Most Popular</span>
        </h3>

        <ol className="sg-steps" aria-label="Steps to measure ring size">
          <li className="sg-step">
            <span className="sg-step-num" aria-hidden="true">1</span>
            <span className="sg-step-text">
              📄 Wrap a thin strip of paper around your finger
            </span>
          </li>
          <li className="sg-step">
            <span className="sg-step-num" aria-hidden="true">2</span>
            <span className="sg-step-text">
              ✏️ Mark where the paper overlaps
            </span>
          </li>
          <li className="sg-step">
            <span className="sg-step-num" aria-hidden="true">3</span>
            <span className="sg-step-text">
              📏 Measure the length in mm with a ruler
            </span>
          </li>
          <li className="sg-step">
            <span className="sg-step-num" aria-hidden="true">4</span>
            <span className="sg-step-text">
              🔍 Look up your size in the chart below
            </span>
          </li>
        </ol>
      </div>

      {/* ── Interactive slider ── */}
      <div className="sg-slider-section">
        <label className="sg-slider-label" htmlFor={sliderId}>
          Drag to find your size
        </label>

        <div className="sg-size-display">
          <div className="sg-size-display-value">
            Indian Size {closestRow.indianSize}
          </div>
          <div className="sg-size-display-label">
            US Size {closestRow.usSize} &bull;{" "}
            <span className="sg-size-display-mm">
              {closestRow.circumferenceMm.toFixed(1)} mm circumference
            </span>
          </div>
        </div>

        <input
          id={sliderId}
          type="range"
          className="sg-slider"
          min={SLIDER_MIN}
          max={SLIDER_MAX}
          step={0.1}
          value={sliderValue}
          onChange={handleSliderChange}
          aria-label="Finger circumference in mm"
          aria-valuemin={SLIDER_MIN}
          aria-valuemax={SLIDER_MAX}
          aria-valuenow={sliderValue}
          aria-valuetext={`${sliderValue.toFixed(1)} mm — Indian Size ${closestRow.indianSize}`}
        />

        <div className="sg-slider-range-labels" aria-hidden="true">
          <span>{SLIDER_MIN} mm</span>
          <span>{SLIDER_MAX} mm</span>
        </div>
      </div>

      {/* ── Save preference ── */}
      <div className="sg-save-section">
        <button className="sg-save-btn" onClick={handleSaveSize} type="button">
          Save My Size
        </button>

        {justSaved && (
          <span className="sg-save-success" role="status" aria-live="polite">
            ✓ Saved!
          </span>
        )}

        {savedSize && !justSaved && (
          <span className="sg-saved-notice" aria-live="polite">
            Your saved size:{" "}
            <span className="sg-saved-size">{savedSize}</span>
          </span>
        )}
      </div>

      {/* ── Size chart ── */}
      <RingSizeTable highlightedIndianSize={closestRow.indianSize} />

      <div className="sg-divider" aria-hidden="true" />

      {/* ── Method 2: Existing ring ── */}
      <div className="sg-method">
        <h3 className="sg-method-title">
          <span className="sg-method-badge" aria-hidden="true">
            2
          </span>
          Measure an Existing Ring
        </h3>
        <p className="sg-method-desc">
          💍 Place an existing ring on a ruler and measure the inner diameter in
          mm. Cross-reference with the <strong>Diameter (mm)</strong> column in
          the table above to find your Indian ring size.
        </p>
      </div>

      <div className="sg-divider" aria-hidden="true" />

      {/* ── Method 3: WhatsApp ── */}
      <div className="sg-method">
        <h3 className="sg-method-title">
          <span className="sg-method-badge" aria-hidden="true">
            3
          </span>
          Ask Us on WhatsApp
        </h3>
        <a
          href="https://wa.me/919876543210?text=Hi%20JOJEWELLS!%20I%20need%20help%20finding%20my%20ring%20size%20%F0%9F%92%8D"
          className="sg-whatsapp-block"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with JOJEWELLS on WhatsApp for ring size help — opens WhatsApp"
        >
          <span className="sg-whatsapp-icon" aria-hidden="true">
            💬
          </span>
          <div>
            <p className="sg-whatsapp-text">
              Not sure? WhatsApp us your finger photo and we&apos;ll help!
            </p>
            <p className="sg-whatsapp-sub">Usually replies within minutes</p>
          </div>
        </a>
      </div>
    </>
  );
}

/* ──────────────────────────────────────────────
   Bangle content
────────────────────────────────────────────── */

function BangleContent() {
  return (
    <>
      <p className="sg-bangle-intro">
        To find your bangle size, measure the widest part of your hand (across
        your knuckles when your fingers are together). Use the table below to
        match your measurement.
      </p>

      <table className="sg-table" aria-label="Bangle size chart">
        <thead>
          <tr>
            <th scope="col">Hand Width (mm)</th>
            <th scope="col">Indian Size</th>
            <th scope="col">Diameter (mm)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>60–63</td>
            <td>2/2</td>
            <td>58</td>
          </tr>
          <tr>
            <td>63–66</td>
            <td>2/4</td>
            <td>60</td>
          </tr>
          <tr>
            <td>66–69</td>
            <td>2/6</td>
            <td>62</td>
          </tr>
          <tr>
            <td>69–72</td>
            <td>2/8</td>
            <td>64</td>
          </tr>
          <tr>
            <td>72–75</td>
            <td>2/10</td>
            <td>66</td>
          </tr>
          <tr>
            <td>75–78</td>
            <td>2/12</td>
            <td>68</td>
          </tr>
        </tbody>
      </table>

      <div className="sg-divider" aria-hidden="true" />

      <a
        href="https://wa.me/919876543210?text=Hi%20JOJEWELLS!%20I%20need%20help%20with%20my%20bangle%20size"
        className="sg-whatsapp-block"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat with JOJEWELLS on WhatsApp for bangle size help — opens WhatsApp"
      >
        <span className="sg-whatsapp-icon" aria-hidden="true">💬</span>
        <div>
          <p className="sg-whatsapp-text">
            Still unsure? WhatsApp us — we&apos;ll help you find the perfect fit!
          </p>
          <p className="sg-whatsapp-sub">Usually replies within minutes</p>
        </div>
      </a>
    </>
  );
}

/* ──────────────────────────────────────────────
   Earring content
────────────────────────────────────────────── */

function EarringContent() {
  return (
    <div className="sg-earring-info">
      <p style={{ fontSize: 32, marginBottom: 12, lineHeight: 1 }}>💎</p>
      <p>
        Earrings at JOJEWELLS use standard hook, stud, or hoop fittings — no
        sizing needed! If you have a specific requirement, feel free to{" "}
        <a
          href="https://wa.me/919876543210?text=Hi%20JOJEWELLS!%20I%20have%20a%20question%20about%20earrings"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: "#832729", fontWeight: 600 }}
        >
          WhatsApp us
        </a>
        .
      </p>
    </div>
  );
}

/* ──────────────────────────────────────────────
   Main modal component
────────────────────────────────────────────── */

const TAB_LABELS: Record<"ring" | "bangle" | "earring", string> = {
  ring: "Ring",
  bangle: "Bangle",
  earring: "Earring",
};

export default function SizeGuide({
  type = "ring",
  isOpen,
  onClose,
}: SizeGuideProps) {
  const titleId = useId();
  const [activeTab, setActiveTab] = useState<"ring" | "bangle" | "earring">(type);
  const modalRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<Element | null>(null);

  // Capture trigger on open so we can restore focus on close
  useEffect(() => {
    if (isOpen) {
      triggerRef.current = document.activeElement;
      // Move focus into modal after paint
      const timer = setTimeout(() => {
        const first = modalRef.current?.querySelector<HTMLElement>(
          FOCUSABLE_SELECTORS
        );
        first?.focus();
      }, 50);
      return () => clearTimeout(timer);
    } else {
      // Restore focus to trigger element
      if (triggerRef.current instanceof HTMLElement) {
        triggerRef.current.focus();
      }
    }
  }, [isOpen]);

  // Sync activeTab when `type` prop changes
  useEffect(() => {
    setActiveTab(type);
  }, [type]);

  // Focus trap + Escape key handler
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key !== "Tab") return;

      const modal = modalRef.current;
      if (!modal) return;

      const focusable = Array.from(
        modal.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTORS)
      ).filter((el) => !el.closest("[aria-hidden='true']") && el.offsetParent !== null);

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
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent body scroll when open
  useEffect(() => {
    if (isOpen) {
      const prev = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = prev;
      };
    }
  }, [isOpen]);

  const handleBackdropClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (e.target === e.currentTarget) onClose();
    },
    [onClose]
  );

  const handleTabClick = useCallback(
    (tab: "ring" | "bangle" | "earring") => {
      setActiveTab(tab);
    },
    []
  );

  if (!isOpen) return null;

  const tabs: Array<"ring" | "bangle" | "earring"> = ["ring", "bangle", "earring"];

  return (
    <div
      className="sg-backdrop"
      onClick={handleBackdropClick}
      aria-hidden="false"
    >
      <div
        ref={modalRef}
        className="sg-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        {/* Drag handle (mobile visual affordance) */}
        <div className="sg-drag-handle" aria-hidden="true" />

        {/* Header */}
        <div className="sg-header">
          <h2 className="sg-title" id={titleId}>
            Size Guide
          </h2>
          <button
            className="sg-close"
            onClick={onClose}
            aria-label="Close size guide"
            type="button"
          >
            ✕
          </button>
        </div>

        {/* Tab switcher */}
        <div className="sg-tabs" role="tablist" aria-label="Jewelry type">
          {tabs.map((tab) => (
            <button
              key={tab}
              role="tab"
              className="sg-tab"
              aria-selected={activeTab === tab}
              aria-controls={`sg-panel-${tab}`}
              id={`sg-tab-${tab}`}
              onClick={() => handleTabClick(tab)}
              type="button"
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </div>

        {/* Tab panels */}
        <div
          id={`sg-panel-ring`}
          role="tabpanel"
          aria-labelledby="sg-tab-ring"
          hidden={activeTab !== "ring"}
        >
          {activeTab === "ring" && <RingContent />}
        </div>

        <div
          id={`sg-panel-bangle`}
          role="tabpanel"
          aria-labelledby="sg-tab-bangle"
          hidden={activeTab !== "bangle"}
        >
          {activeTab === "bangle" && <BangleContent />}
        </div>

        <div
          id={`sg-panel-earring`}
          role="tabpanel"
          aria-labelledby="sg-tab-earring"
          hidden={activeTab !== "earring"}
        >
          {activeTab === "earring" && <EarringContent />}
        </div>
      </div>
    </div>
  );
}
