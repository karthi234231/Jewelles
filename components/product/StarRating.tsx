"use client";

import { useState } from "react";

interface StarRatingProps {
  rating: number;
  maxRating?: number;
  size?: "sm" | "md" | "lg";
  showCount?: boolean;
  count?: number;
  interactive?: boolean;
  onChange?: (rating: number) => void;
}

const SIZE_MAP: Record<"sm" | "md" | "lg", number> = {
  sm: 14,
  md: 18,
  lg: 24,
};

const FILLED_COLOR = "#C5A059";
const EMPTY_COLOR = "#e0e0e0";

export default function StarRating({
  rating,
  maxRating = 5,
  size = "md",
  showCount = false,
  count,
  interactive = false,
  onChange,
}: StarRatingProps) {
  const [hovered, setHovered] = useState<number | null>(null);

  const px = SIZE_MAP[size];
  const displayRating = interactive && hovered !== null ? hovered : rating;

  function getStarType(index: number): "full" | "half" | "empty" {
    const val = displayRating - index;
    if (val >= 1) return "full";
    if (val >= 0.5) return "half";
    return "empty";
  }

  function handleClick(index: number) {
    if (interactive && onChange) {
      onChange(index + 1);
    }
  }

  return (
    <span className="star-rating" aria-label={`${rating} out of ${maxRating} stars`}>
      {Array.from({ length: maxRating }, (_, i) => {
        const type = getStarType(i);
        const label = `${i + 1} star`;

        return (
          <span
            key={i}
            className={`star${interactive ? " interactive" : ""}`}
            style={{ fontSize: px, lineHeight: 1 }}
            onClick={() => handleClick(i)}
            onMouseEnter={() => interactive && setHovered(i + 1)}
            onMouseLeave={() => interactive && setHovered(null)}
            aria-label={interactive ? label : undefined}
            role={interactive ? "button" : undefined}
          >
            {type === "full" ? (
              <span style={{ color: FILLED_COLOR }}>★</span>
            ) : type === "half" ? (
              <span style={{ position: "relative", display: "inline-block", color: EMPTY_COLOR }}>
                ★
                <span
                  style={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    width: "50%",
                    overflow: "hidden",
                    color: FILLED_COLOR,
                  }}
                >
                  ★
                </span>
              </span>
            ) : (
              <span style={{ color: EMPTY_COLOR }}>★</span>
            )}
          </span>
        );
      })}
      {showCount && count !== undefined && (
        <span className="star-count">({count} reviews)</span>
      )}
    </span>
  );
}
