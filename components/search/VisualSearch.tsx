"use client";

import {
  useRef,
  useState,
  useCallback,
  useEffect,
  type DragEvent,
  type KeyboardEvent,
  type ChangeEvent,
} from "react";
import Link from "next/link";
import "@/styles/components/visual-search.css";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface VisualSearchProps {
  isOpen: boolean;
  onClose: () => void;
}

interface Product {
  id: string;
  name: string;
  subtitle?: string;
  category?: string;
  price: number;
  oldPrice?: number;
  images: string[];
  description?: string;
}

interface VisualMatch {
  product: Product;
  confidence: number;
  matchReason: string;
}

interface ApiResponse {
  matches?: VisualMatch[];
  error?: string;
}

type UIState = "idle" | "preview" | "loading" | "results" | "no-matches" | "error";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function validateImageFile(file: File): string | null {
  if (!ACCEPTED_TYPES.includes(file.type)) {
    return "Please upload a JPEG, PNG, or WebP image";
  }
  if (file.size > MAX_SIZE_BYTES) {
    return "Image must be under 5MB";
  }
  return null;
}

function getConfidenceLevel(confidence: number): "high" | "medium" | "low" {
  if (confidence > 0.85) return "high";
  if (confidence > 0.65) return "medium";
  return "low";
}

function formatConfidence(confidence: number): string {
  return `${Math.round(confidence * 100)}%`;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg className="vs-drop-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="3" ry="3" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <polyline points="21 15 16 10 5 21" />
    </svg>
  );
}

function CameraIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  );
}

function ErrorIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------

export default function VisualSearch({ isOpen, onClose }: VisualSearchProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const [uiState, setUiState] = useState<UIState>("idle");
  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [matches, setMatches] = useState<VisualMatch[]>([]);
  const [searchError, setSearchError] = useState<string | null>(null);

  // ---------------------------------------------------------------------------
  // Cleanup preview URL on unmount / when preview changes
  // ---------------------------------------------------------------------------

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // ---------------------------------------------------------------------------
  // Cancel in-flight request when modal closes
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!isOpen) {
      abortControllerRef.current?.abort();
    }
  }, [isOpen]);

  // ---------------------------------------------------------------------------
  // File handling
  // ---------------------------------------------------------------------------

  const handleFile = useCallback(
    (file: File) => {
      setFileError(null);
      setSearchError(null);

      const validationError = validateImageFile(file);
      if (validationError) {
        setFileError(validationError);
        return;
      }

      // Revoke previous preview URL before creating a new one
      setPreviewUrl((prev) => {
        if (prev) URL.revokeObjectURL(prev);
        return URL.createObjectURL(file);
      });

      setUiState("preview");
      runSearch(file);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  async function runSearch(file: File) {
    setUiState("loading");

    // Abort any previous in-flight request
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const formData = new FormData();
      formData.append("image", file);

      const res = await fetch("/api/visual-search", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });

      if (!res.ok) {
        const data: ApiResponse = await res.json().catch(() => ({}));
        throw new Error(data.error ?? "Search failed. Please try again.");
      }

      const data: ApiResponse = await res.json();
      const resultMatches = data.matches ?? [];

      if (resultMatches.length === 0) {
        setUiState("no-matches");
      } else {
        setMatches(resultMatches);
        setUiState("results");
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      setSearchError(
        err instanceof Error ? err.message : "Search failed. Please try again."
      );
      setUiState("error");
    }
  }

  // ---------------------------------------------------------------------------
  // Input change
  // ---------------------------------------------------------------------------

  const handleInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) handleFile(file);
      // Reset input value so the same file can be re-selected
      e.target.value = "";
    },
    [handleFile]
  );

  // ---------------------------------------------------------------------------
  // Drag & Drop (useCallback — stable references)
  // ---------------------------------------------------------------------------

  const handleDragEnter = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragOver = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) handleFile(file);
    },
    [handleFile]
  );

  // ---------------------------------------------------------------------------
  // Keyboard accessibility for drop zone
  // ---------------------------------------------------------------------------

  const handleDropZoneKeyDown = useCallback((e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fileInputRef.current?.click();
    }
  }, []);

  // ---------------------------------------------------------------------------
  // Reset
  // ---------------------------------------------------------------------------

  const handleReset = useCallback(() => {
    abortControllerRef.current?.abort();
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setUiState("idle");
    setMatches([]);
    setFileError(null);
    setSearchError(null);
    setIsDragging(false);
  }, []);

  // ---------------------------------------------------------------------------
  // Guard: don't render when closed
  // ---------------------------------------------------------------------------

  if (!isOpen) return null;

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div
      className="vs-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="vs-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Visual product search"
      >
        {/* Header */}
        <div className="vs-modal-header">
          <h2 className="vs-modal-title">Visual Search</h2>
          <button
            className="vs-modal-close"
            onClick={onClose}
            aria-label="Close visual search"
          >
            <CloseIcon />
          </button>
        </div>

        {/* Hidden file inputs */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="vs-file-input"
          aria-hidden="true"
          tabIndex={-1}
          onChange={handleInputChange}
        />
        {/* Camera input — capture="environment" opens rear camera on mobile */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          className="vs-file-input"
          aria-hidden="true"
          tabIndex={-1}
          onChange={handleInputChange}
        />

        {/* ------------------------------------------------------------------ */}
        {/* IDLE STATE — Drop Zone                                              */}
        {/* ------------------------------------------------------------------ */}
        {uiState === "idle" && (
          <>
            <div
              className={`vs-drop-zone${isDragging ? " is-dragging" : ""}`}
              role="button"
              tabIndex={0}
              aria-label="Drop an image here or press Enter to browse files"
              onDragEnter={handleDragEnter}
              onDragLeave={handleDragLeave}
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onKeyDown={handleDropZoneKeyDown}
              onClick={() => fileInputRef.current?.click()}
            >
              <UploadIcon />
              {isDragging ? (
                <p className="vs-drop-dragging-label">Drop to search</p>
              ) : (
                <>
                  <p className="vs-drop-title">Upload a photo to find similar jewelry</p>
                  <p className="vs-drop-subtitle">
                    Drag & drop an image here, or use the buttons below.
                    <br />
                    JPEG, PNG, WebP · max 5 MB
                  </p>
                </>
              )}

              {!isDragging && (
                <div
                  className="vs-drop-buttons"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    className="btn-vs-upload"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                      <polyline points="16 16 12 12 8 16" />
                      <line x1="12" y1="12" x2="12" y2="21" />
                      <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
                    </svg>
                    Choose Photo
                  </button>
                  <button
                    type="button"
                    className="btn-vs-camera"
                    onClick={() => cameraInputRef.current?.click()}
                  >
                    <CameraIcon />
                    Take Photo
                  </button>
                </div>
              )}
            </div>

            {fileError && (
              <div className="vs-error-banner" role="alert">
                <ErrorIcon />
                {fileError}
              </div>
            )}
          </>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* PREVIEW STATE (shown briefly while search is loading)               */}
        {/* ------------------------------------------------------------------ */}
        {(uiState === "preview" || uiState === "loading") && previewUrl && (
          <div className="vs-preview-section">
            <div className="vs-preview-thumb" aria-hidden="true">
              <img src={previewUrl} alt="Your uploaded photo" />
            </div>
            <div className="vs-preview-info">
              <p className="vs-preview-label">Photo uploaded</p>
              {uiState === "loading" && (
                <div
                  className="vs-loading"
                  aria-busy="true"
                  aria-label="Searching for similar products"
                  role="status"
                >
                  <span className="vs-spinner" aria-hidden="true" />
                  Finding similar jewelry…
                </div>
              )}
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* RESULTS STATE                                                        */}
        {/* ------------------------------------------------------------------ */}
        {uiState === "results" && (
          <>
            {previewUrl && (
              <div className="vs-preview-section">
                <div className="vs-preview-thumb" aria-hidden="true">
                  <img src={previewUrl} alt="Your uploaded photo" />
                </div>
                <div className="vs-preview-info">
                  <p className="vs-preview-label">Your photo</p>
                  <button
                    type="button"
                    className="btn-vs-retry"
                    onClick={handleReset}
                  >
                    Try another photo
                  </button>
                </div>
              </div>
            )}

            <div className="vs-results-header">
              <h3 className="vs-results-title">Visual matches for your photo</h3>
            </div>

            <div
              className="vs-results-grid"
              aria-live="polite"
              aria-label={`${matches.length} visual matches found`}
            >
              {matches.map(({ product, confidence, matchReason }) => {
                const level = getConfidenceLevel(confidence);
                return (
                  <article key={`${product.id}-${confidence}`} className="vs-result-card">
                    <div className="vs-result-image-wrap">
                      <img
                        src={product.images[0] ?? ""}
                        alt={product.name}
                        loading="lazy"
                      />
                      <span
                        className={`vs-confidence-chip ${level}`}
                        aria-label={`Match confidence: ${formatConfidence(confidence)}`}
                      >
                        {formatConfidence(confidence)}
                      </span>
                    </div>
                    <div className="vs-result-info">
                      <h4 className="vs-result-name">{product.name}</h4>
                      <p className="vs-result-match-reason">{matchReason}</p>
                      <p className="vs-result-price">
                        &#8377;{product.price.toLocaleString("en-IN")}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* NO MATCHES STATE                                                     */}
        {/* ------------------------------------------------------------------ */}
        {uiState === "no-matches" && (
          <div className="vs-no-matches" aria-live="polite">
            <div className="vs-no-matches-icon" aria-hidden="true">🔍</div>
            <p className="vs-no-matches-text">
              No matches found. Try a different photo or browse our collections.
            </p>
            <div style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
              <button type="button" className="btn-vs-retry" onClick={handleReset}>
                Try another photo
              </button>
              <Link href="/collections" className="btn-vs-browse" onClick={onClose}>
                Browse Collections
              </Link>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------------------ */}
        {/* ERROR STATE                                                          */}
        {/* ------------------------------------------------------------------ */}
        {uiState === "error" && (
          <div className="vs-no-matches" role="alert" aria-live="assertive">
            <div className="vs-no-matches-icon" aria-hidden="true">⚠️</div>
            <p className="vs-no-matches-text">
              {searchError ?? "Search failed. Please try again."}
            </p>
            <button type="button" className="btn-vs-retry" onClick={handleReset}>
              Try again
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
