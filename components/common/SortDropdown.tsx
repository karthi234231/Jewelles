"use client";
import { useEffect, useId, useRef, useState } from "react";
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
  const [isOpen, setIsOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const listboxRef = useRef<HTMLUListElement>(null);
  const buttonId = useId();
  const listboxId = useId();

  const selectedOption = SORT_OPTIONS.find((o) => o.value === value) ?? SORT_OPTIONS[0];
  const selectedIndex = SORT_OPTIONS.findIndex((o) => o.value === value);

  /* Close on outside click */
  useEffect(() => {
    if (!isOpen) return;
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  /* Move DOM focus to the focused option when focusedIndex changes */
  useEffect(() => {
    if (!isOpen || focusedIndex < 0) return;
    const list = listboxRef.current;
    if (!list) return;
    const options = list.querySelectorAll<HTMLLIElement>('[role="option"]');
    options[focusedIndex]?.focus();
  }, [isOpen, focusedIndex]);

  function handleButtonKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setIsOpen(true);
      setFocusedIndex(selectedIndex >= 0 ? selectedIndex : 0);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIsOpen(true);
      setFocusedIndex(selectedIndex >= 0 ? selectedIndex : SORT_OPTIONS.length - 1);
    }
  }

  function handleOptionKeyDown(e: React.KeyboardEvent<HTMLLIElement>, index: number) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusedIndex((index + 1) % SORT_OPTIONS.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusedIndex((index - 1 + SORT_OPTIONS.length) % SORT_OPTIONS.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onChange(SORT_OPTIONS[index].value);
      setIsOpen(false);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setIsOpen(false);
    } else if (e.key === "Home") {
      e.preventDefault();
      setFocusedIndex(0);
    } else if (e.key === "End") {
      e.preventDefault();
      setFocusedIndex(SORT_OPTIONS.length - 1);
    }
  }

  function handleOptionClick(optValue: string) {
    onChange(optValue);
    setIsOpen(false);
  }

  function handleButtonClick() {
    setIsOpen((prev) => {
      if (!prev) setFocusedIndex(selectedIndex >= 0 ? selectedIndex : 0);
      return !prev;
    });
  }

  return (
    <div
      ref={containerRef}
      style={{ display: "flex", alignItems: "center", gap: 8, position: "relative" }}
    >
      <span
        id={`${buttonId}-label`}
        style={{ fontSize: 14, color: "#555", fontWeight: 500, flexShrink: 0 }}
        aria-hidden="true"
      >
        Sort:
      </span>
      <button
        id={buttonId}
        type="button"
        className="sort-dropdown"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-labelledby={`${buttonId}-label ${buttonId}`}
        aria-controls={listboxId}
        onClick={handleButtonClick}
        onKeyDown={handleButtonKeyDown}
      >
        {selectedOption.label}
      </button>

      {isOpen && (
        <ul
          ref={listboxRef}
          id={listboxId}
          role="listbox"
          aria-label="Sort products"
          aria-activedescendant={focusedIndex >= 0 ? `${listboxId}-option-${focusedIndex}` : undefined}
          className="sort-dropdown-listbox"
          tabIndex={-1}
        >
          {SORT_OPTIONS.map((opt, index) => {
            const isSelected = opt.value === value;
            return (
              <li
                key={opt.value}
                id={`${listboxId}-option-${index}`}
                role="option"
                aria-selected={isSelected}
                tabIndex={0}
                className={`sort-dropdown-option${isSelected ? " selected" : ""}${focusedIndex === index ? " focused" : ""}`}
                onClick={() => handleOptionClick(opt.value)}
                onKeyDown={(e) => handleOptionKeyDown(e, index)}
              >
                {opt.label}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
