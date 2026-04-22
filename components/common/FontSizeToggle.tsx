'use client';

import { useEffect, useState } from 'react';
import '@/styles/components/fonttoggle.css';

type FontSize = 'small' | 'normal' | 'large' | 'xlarge';

interface SizeOption {
  value: FontSize;
  label: string;
  ariaLabel: string;
}

const SIZE_OPTIONS: SizeOption[] = [
  { value: 'small',  label: 'A',   ariaLabel: 'Set font size to small' },
  { value: 'normal', label: 'A',   ariaLabel: 'Set font size to normal' },
  { value: 'large',  label: 'A+',  ariaLabel: 'Set font size to large' },
  { value: 'xlarge', label: 'A++', ariaLabel: 'Set font size to extra large' },
];

const STORAGE_KEY = 'joje_font_size';

const FontSizeToggle = () => {
  const [activeSize, setActiveSize] = useState<FontSize>('normal');

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY) as FontSize | null;
    const initial: FontSize =
      stored && ['small', 'normal', 'large', 'xlarge'].includes(stored)
        ? stored
        : 'normal';
    setActiveSize(initial);
    document.documentElement.setAttribute('data-font-size', initial);
  }, []);

  const handleSizeChange = (size: FontSize) => {
    setActiveSize(size);
    localStorage.setItem(STORAGE_KEY, size);
    document.documentElement.setAttribute('data-font-size', size);
  };

  return (
    <div className="font-toggle" role="group" aria-label="Text size controls">
      <span className="font-toggle-label">Text Size:</span>
      {SIZE_OPTIONS.map((option) => (
        <button
          key={option.value}
          className={`font-btn${activeSize === option.value ? ' active' : ''}`}
          aria-label={option.ariaLabel}
          aria-pressed={activeSize === option.value}
          onClick={() => handleSizeChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
};

export default FontSizeToggle;
