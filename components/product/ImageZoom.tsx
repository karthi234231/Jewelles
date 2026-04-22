"use client";

import {
  useRef,
  useState,
  useCallback,
  useEffect,
  MouseEvent as ReactMouseEvent,
} from "react";

interface ImageZoomProps {
  src: string;
  alt: string;
  className?: string;
  zoomFactor?: number;
}

interface LensPosition {
  x: number;
  y: number;
}

const LENS_SIZE = 120;

export default function ImageZoom({
  src,
  alt,
  className,
  zoomFactor = 2.5,
}: ImageZoomProps) {
  // --- Desktop state ---
  const [lensVisible, setLensVisible] = useState(false);
  const [lensPos, setLensPos] = useState<LensPosition>({ x: 0, y: 0 });
  const [bgPos, setBgPos] = useState({ x: 0, y: 0 });

  // --- Mobile state ---
  const [mobileZoomed, setMobileZoomed] = useState(false);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });

  const imgRef = useRef<HTMLImageElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const zoomPanelRef = useRef<HTMLDivElement>(null);

  // Mobile touch tracking
  const lastTapRef = useRef<number>(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const panOffsetRef = useRef({ x: 0, y: 0 });
  const velocityRef = useRef({ x: 0, y: 0 });
  const rafRef = useRef<number | null>(null);

  // ─── Desktop: mouse handlers ───────────────────────────────────────────────

  const handleMouseMove = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      const img = imgRef.current;
      if (!img) return;

      const rect = img.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Clamp lens so it stays inside the image
      const clampedX = Math.max(LENS_SIZE / 2, Math.min(rect.width - LENS_SIZE / 2, mouseX));
      const clampedY = Math.max(LENS_SIZE / 2, Math.min(rect.height - LENS_SIZE / 2, mouseY));

      setLensPos({ x: clampedX - LENS_SIZE / 2, y: clampedY - LENS_SIZE / 2 });

      // Background position for zoom panel
      const ratioX = clampedX / rect.width;
      const ratioY = clampedY / rect.height;
      setBgPos({
        x: ratioX * rect.width * zoomFactor - (zoomPanelRef.current?.clientWidth ?? 300) / 2,
        y: ratioY * rect.height * zoomFactor - (zoomPanelRef.current?.clientHeight ?? 300) / 2,
      });
    },
    [zoomFactor]
  );

  const handleMouseEnter = useCallback(() => setLensVisible(true), []);
  const handleMouseLeave = useCallback(() => setLensVisible(false), []);

  // ─── Keyboard: Escape exits zoom ──────────────────────────────────────────

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setLensVisible(false);
        setMobileZoomed(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  // ─── Mobile: lock body scroll when zoomed ─────────────────────────────────

  useEffect(() => {
    if (mobileZoomed) {
      document.body.style.overflow = "hidden";
      document.body.style.touchAction = "none";
    } else {
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
      // Reset pan
      setPanOffset({ x: 0, y: 0 });
      panOffsetRef.current = { x: 0, y: 0 };
    }
    return () => {
      document.body.style.overflow = "";
      document.body.style.touchAction = "";
    };
  }, [mobileZoomed]);

  // ─── Mobile: momentum panning ─────────────────────────────────────────────

  const applyMomentum = useCallback(() => {
    const friction = 0.85;
    velocityRef.current = {
      x: velocityRef.current.x * friction,
      y: velocityRef.current.y * friction,
    };

    const container = containerRef.current;
    const img = imgRef.current;
    if (!container || !img) return;

    const maxPanX = (img.naturalWidth * 2 - container.clientWidth) / 2;
    const maxPanY = (img.naturalHeight * 2 - container.clientHeight) / 2;

    panOffsetRef.current = {
      x: Math.max(-maxPanX, Math.min(maxPanX, panOffsetRef.current.x + velocityRef.current.x)),
      y: Math.max(-maxPanY, Math.min(maxPanY, panOffsetRef.current.y + velocityRef.current.y)),
    };

    setPanOffset({ ...panOffsetRef.current });

    if (
      Math.abs(velocityRef.current.x) > 0.2 ||
      Math.abs(velocityRef.current.y) > 0.2
    ) {
      rafRef.current = requestAnimationFrame(applyMomentum);
    }
  }, []);

  const handleTouchStart = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      velocityRef.current = { x: 0, y: 0 };

      const now = Date.now();
      const touch = e.touches[0];

      // Double-tap detection (threshold: 300ms)
      if (now - lastTapRef.current < 300) {
        e.preventDefault();
        setMobileZoomed((prev) => !prev);
        lastTapRef.current = 0;
      } else {
        lastTapRef.current = now;
        if (mobileZoomed) {
          touchStartRef.current = { x: touch.clientX, y: touch.clientY };
        }
      }
    },
    [mobileZoomed]
  );

  const handleTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (!mobileZoomed || !touchStartRef.current) return;
      e.preventDefault();
      e.stopPropagation();

      const touch = e.touches[0];
      const dx = touch.clientX - touchStartRef.current.x;
      const dy = touch.clientY - touchStartRef.current.y;

      velocityRef.current = { x: dx * 0.5, y: dy * 0.5 };

      touchStartRef.current = { x: touch.clientX, y: touch.clientY };

      const container = containerRef.current;
      const img = imgRef.current;
      if (!container || !img) return;

      const maxPanX = (container.clientWidth * (2 - 1)) / 2;
      const maxPanY = (container.clientHeight * (2 - 1)) / 2;

      panOffsetRef.current = {
        x: Math.max(-maxPanX, Math.min(maxPanX, panOffsetRef.current.x + dx)),
        y: Math.max(-maxPanY, Math.min(maxPanY, panOffsetRef.current.y + dy)),
      };
      setPanOffset({ ...panOffsetRef.current });
    },
    [mobileZoomed]
  );

  const handleTouchEnd = useCallback(() => {
    touchStartRef.current = null;
    if (mobileZoomed) {
      rafRef.current = requestAnimationFrame(applyMomentum);
    }
  }, [mobileZoomed, applyMomentum]);

  // Cleanup RAF on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  // ─── Determine zoom panel placement ───────────────────────────────────────

  // We'll always render the panel; its visibility is controlled by opacity/pointer-events
  const imgRect = imgRef.current?.getBoundingClientRect();
  const showRightPanel =
    typeof window !== "undefined" && (imgRect?.right ?? 0) + 320 < window.innerWidth;

  return (
    <div
      ref={containerRef}
      className={className}
      style={{ position: "relative", display: "block", overflow: "hidden" }}
      onMouseMove={handleMouseMove}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      role="img"
      aria-label={alt}
    >
      {/* Main image */}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          objectFit: "cover",
          cursor: mobileZoomed ? "grab" : lensVisible ? "crosshair" : "zoom-in",
          transform: mobileZoomed
            ? `scale(2) translate(${panOffset.x / 2}px, ${panOffset.y / 2}px)`
            : "scale(1)",
          transition: mobileZoomed ? "transform 0.25s ease" : "transform 0.2s ease",
          userSelect: "none",
          WebkitUserSelect: "none",
          touchAction: mobileZoomed ? "none" : "auto",
        }}
        draggable={false}
      />

      {/* Desktop: Magnifier lens overlay */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          top: lensPos.y,
          left: lensPos.x,
          width: LENS_SIZE,
          height: LENS_SIZE,
          borderRadius: "50%",
          border: "2px solid rgba(131, 39, 41, 0.7)",
          boxShadow: "0 0 0 1px rgba(255,255,255,0.5) inset",
          pointerEvents: "none",
          opacity: lensVisible ? 1 : 0,
          transition: "opacity 0.2s ease",
          background: "rgba(255,255,255,0.1)",
          backdropFilter: "brightness(1.1)",
        }}
      />

      {/* Desktop: Zoom panel — positioned to the right or above */}
      {lensVisible && (
        <div
          ref={zoomPanelRef}
          aria-hidden="true"
          style={{
            position: "fixed",
            top: imgRect ? imgRect.top : 0,
            left: showRightPanel
              ? (imgRect ? imgRect.right + 12 : 0)
              : (imgRect ? imgRect.left : 0),
            bottom: showRightPanel ? undefined : (imgRect ? window.innerHeight - imgRect.top + 12 : 0),
            width: 300,
            height: showRightPanel ? 380 : 240,
            overflow: "hidden",
            borderRadius: 12,
            border: "2px solid #e0d8cc",
            boxShadow: "0 8px 32px rgba(0,0,0,0.18)",
            background: "#f8f4ef",
            pointerEvents: "none",
            zIndex: 200,
            opacity: lensVisible ? 1 : 0,
            transition: "opacity 0.2s ease",
          }}
        >
          <div
            style={{
              width: "100%",
              height: "100%",
              backgroundImage: `url(${src})`,
              backgroundRepeat: "no-repeat",
              backgroundSize: `${(imgRect?.width ?? 300) * zoomFactor}px ${(imgRect?.height ?? 300) * zoomFactor}px`,
              backgroundPosition: `-${bgPos.x}px -${bgPos.y}px`,
            }}
          />
        </div>
      )}

      {/* Mobile zoom exit hint */}
      {mobileZoomed && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            bottom: 12,
            left: "50%",
            transform: "translateX(-50%)",
            background: "rgba(0,0,0,0.55)",
            color: "#fff",
            fontSize: 12,
            padding: "4px 14px",
            borderRadius: 99,
            pointerEvents: "none",
            whiteSpace: "nowrap",
          }}
        >
          Tap to exit zoom
        </div>
      )}
    </div>
  );
}
