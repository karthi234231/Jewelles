"use client";
import "@/styles/components/filter.css";

interface SortDropdownProps {
  value: string;
  onChange: (val: string) => void;
}

const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: "newest", label: "Newest First" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "discount", label: "Highest Discount" },
];

export default function SortDropdown({ value, onChange }: SortDropdownProps) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span style={{ fontSize: 14, color: "#555", fontWeight: 500, flexShrink: 0 }}>
        Sort:
      </span>
      <select
        className="sort-dropdown"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Sort products"
      >
        {SORT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
