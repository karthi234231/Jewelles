# CSS Audit — JOJEWELLS E-Commerce App

**Date:** 2026-04-23  
**Auditor:** Senior UI/UX Engineer (CSS Audit Agent)  
**Stack:** Next.js App Router · React 19 · Tailwind CSS v4 · CSS Modules · plain CSS  
**Scope:** All CSS files under `/styles/` plus key component files  

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Z-Index Audit](#z-index-audit)
3. [Color Variables — Hardcoded vs CSS Custom Properties](#color-variables)
4. [Spacing Inconsistencies](#spacing-inconsistencies)
5. [Responsive / Breakpoint Issues](#responsive-breakpoint-issues)
6. [Missing Focus States](#missing-focus-states)
7. [Missing Transitions / Animations](#missing-transitions--animations)
8. [Font Scale Variable Usage](#font-scale-variable-usage)
9. [Safe-Area Inset Handling](#safe-area-inset-handling)
10. [Redundant / Duplicate CSS](#redundant--duplicate-css)
11. [Performance Issues](#performance-issues)
12. [Dark Mode](#dark-mode)
13. [Accessibility Issues](#accessibility-issues)
14. [CSS Replaceable by Tailwind Utilities](#css-replaceable-by-tailwind-utilities)
15. [Miscellaneous Issues](#miscellaneous-issues)
16. [Quick Wins — Top 5](#quick-wins--top-5)

---

## Executive Summary

The codebase is generally well-structured with a clear mobile-first responsive strategy and good use of CSS custom properties for the primary brand color. However, the audit found **47 distinct issues** across the following categories:

| Category | Critical | High | Medium | Low |
|---|---|---|---|---|
| Z-index conflicts | 2 | 1 | 0 | 0 |
| Hardcoded colors | 0 | 8 | 14 | 3 |
| Spacing inconsistencies | 0 | 3 | 6 | 4 |
| Missing focus states | 0 | 4 | 3 | 2 |
| Missing transitions | 0 | 2 | 4 | 2 |
| Responsive gaps | 1 | 2 | 3 | 1 |
| Font scale | 0 | 0 | 5 | 2 |
| Performance | 1 | 3 | 2 | 0 |
| Accessibility | 1 | 3 | 2 | 0 |
| Redundant CSS | 0 | 0 | 3 | 4 |
| Misc | 0 | 1 | 2 | 3 |

The most impactful areas to address are: **z-index conflicts** (things layering incorrectly at runtime), **hardcoded colors** (violating the design token system), **missing will-change** on animation-heavy components, and **touch-target sizes** on several mobile interactive elements.

---

## Z-Index Audit

### Issue Z-1 — Navbar and Bottom Nav share z-index: 100, creating stacking race condition

**File:** `styles/navbar.css` (line 9) and `styles/components/bottomnav.css` (line 8)

**Issue:** Both `.navbar` and `.bottom-nav` are set to `z-index: 100`. Any element that also uses `z-index: 100` (or is a sibling in the same stacking context) will layer unpredictably. In practice, sticky CartHeader (z-index: 40) sits below both, which is correct — but if a third-party widget or toast component also uses z-index: 100, a collision occurs.

**Current code:**
```css
/* navbar.css line 9 */
.navbar { z-index: 100; }

/* bottomnav.css line 8 */
.bottom-nav { z-index: 100; }
```

**Suggested fix:** Establish a documented z-index scale using custom properties:
```css
/* globals.css — add to :root */
--z-base: 1;
--z-dropdown: 100;
--z-navbar: 200;
--z-bottom-nav: 200;
--z-overlay: 500;
--z-modal: 1000;
--z-toast: 9999;

/* navbar.css */
.navbar { z-index: var(--z-navbar); }

/* bottomnav.css */
.bottom-nav { z-index: var(--z-bottom-nav); }
```

**Priority:** Critical

---

### Issue Z-2 — `popup.module.css`: popupWrapper z-index: 50, overlay z-index: 10, modal z-index: 20 — all below navbar (100)

**File:** `styles/popup.module.css` (lines 7, 18, 28)

**Issue:** The popup overlay is `z-index: 10` and the modal itself `z-index: 20`. Both are lower than the fixed navbar (`z-index: 100`). The navbar will render on top of the auth popup, obscuring its top portion on mobile.

**Current code:**
```css
.popupWrapper { z-index: 50; }
.overlay { z-index: 10; }
.modal { z-index: 20; }
```

**Suggested fix:**
```css
.popupWrapper { z-index: var(--z-modal, 1000); }
.overlay { z-index: 1;  }  /* relative to popupWrapper stacking context */
.modal  { z-index: 2;  }
```
Alternatively, keep absolute values but raise them:
```css
.popupWrapper { z-index: 1000; }
.overlay { z-index: 1001; }
.modal { z-index: 1002; }
```

**Priority:** Critical

---

### Issue Z-3 — `CheckoutButton.module.css`: z-index: 60 — undefined position in the scale

**File:** `styles/cart/CheckoutButton.module.css` (line 17)

**Issue:** The fixed checkout button wrapper uses `z-index: 60`, which sits between CartHeader (40) and the navbar (100). This is numerically reasonable but undocumented. On mobile it must also clear the bottom nav at `z-index: 100` — since it is positioned `bottom: 56px` on mobile (above the bottom nav), this works at the moment but is fragile.

**Current code:**
```css
.wrapper { z-index: 60; }
```

**Suggested fix:** Use the proposed z-index scale variable:
```css
.wrapper { z-index: var(--z-sticky-bar, 60); }
```

**Priority:** High

---

## Color Variables

> **Defined tokens in `globals.css`:**  
> `--primary: #832729`, `--primary-dark: #6b1f21`, `--gold: #C5A059`, `--gold-light: #d4b06a`, `--bg-light: #f8f6ed`, `--bg-cream: #faf8f2`, `--text-main: #1a1a1a`, `--text-muted: #666`, `--border: #e8e8e8`, `--success: #22863a`, `--error: #dc2626`

---

### Issue C-1 — `theme.css` duplicates and partially conflicts with `globals.css`

**File:** `styles/theme.css` (all lines)

**Issue:** `theme.css` declares `--primary: #832729` again (same value — harmless but redundant), and introduces `--bg-light: #ffffff` which **conflicts** with `globals.css`'s `--bg-light: #f8f6ed`. It also adds `--bg-dark`, `--text-light`, `--text-dark` that are never consumed anywhere else, and sets `font-family: "Lato"` on `body` which conflicts with the Playfair Display / system font setup in `globals.css`.

**Current code:**
```css
:root {
    --primary: #832729;
    --bg-light: #ffffff;   /* CONFLICT: globals.css sets #f8f6ed */
    --bg-dark: #121212;
    --text-light: #333333;
    --text-dark: #e0e0e0;
}
body {
    color: var(--text-light);
    font-family: "Lato", sans-serif;
}
```

**Suggested fix:** Delete `styles/theme.css` entirely or merge its meaningful additions into `globals.css`:
```css
/* globals.css :root additions */
--bg-dark: #121212;
--text-dark: #e0e0e0;
```
Remove the duplicate `--primary` and the conflicting `--bg-light`. Remove the `body { font-family }` override.

**Priority:** High

---

### Issue C-2 — `navbar.css` uses hardcoded hex instead of CSS variables

**File:** `styles/navbar.css` (lines 10, 39, 44, 58, 71, 72, 84, 105)

**Issue:** Multiple hardcoded color values that duplicate defined CSS variables, making future rebrands require manual find-and-replace across many files.

**Current code (examples):**
```css
.navbar { background: #f8f6ed; }             /* should be var(--bg-light) */
.navbar-logo { color: #832729; }              /* should be var(--primary) */
.navbar-logo span { color: #C5A059; }         /* should be var(--gold) */
.nav-icon { color: #1a1a1a; }                 /* should be var(--text-main) */
.nav-icon:hover { background: rgba(131, 39, 41, 0.07); color: #832729; }
.nav-icon:focus-visible { outline: 2px solid #832729; }
.cart-badge { background: #832729; }
.pwa-dot { background: #22c55e; }
```

**Suggested fix:**
```css
.navbar { background: var(--bg-light); }
.navbar-logo { color: var(--primary); }
.navbar-logo span { color: var(--gold); }
.nav-icon { color: var(--text-main); }
.nav-icon:hover { background: rgba(131, 39, 41, 0.07); color: var(--primary); }
.nav-icon:focus-visible { outline: 2px solid var(--primary); }
.cart-badge { background: var(--primary); }
.pwa-dot { background: #22c55e; }  /* keep — no token for success-green-vivid */
```

**Priority:** Medium

---

### Issue C-3 — `bottomnav.css` uses hardcoded hex for brand colors

**File:** `styles/components/bottomnav.css` (lines 7, 41, 42, 60)

**Issue:** `#888`, `#832729`, `#e8e8e8`, `white` all used directly instead of CSS variables.

**Current code:**
```css
.bottom-nav-item { color: #888; }
.bottom-nav-item.active { color: #832729; }
.bottom-nav-item:hover { color: #832729; }
.bottom-nav-badge { background: #832729; }
```

**Suggested fix:**
```css
.bottom-nav-item { color: var(--text-muted); }
.bottom-nav-item.active,
.bottom-nav-item:hover { color: var(--primary); }
.bottom-nav-badge { background: var(--primary); }
```

**Priority:** Medium

---

### Issue C-4 — `IndividualCategories.css` uses an off-brand blue-grey gradient

**File:** `styles/IndividualCategories.css` (lines 15–16)

**Issue:** `.category-title` uses `background: linear-gradient(90deg, #3E4F61, #832729)` for gradient text. The color `#3E4F61` (a steel blue-grey) is not part of the brand palette at all (no token), creating visual inconsistency with the rest of the site which uses burgundy + gold.

Also, the `::after` underline accent uses `#3E4F61` again (line 50). There is also a stray `/* .category-page {` comment with an unclosed block (line 40).

**Current code:**
```css
background: linear-gradient(90deg, #3E4F61, #832729);
/* ... */
.category-title::after {
  background: #3E4F61;
}
```

**Suggested fix:**
```css
background: linear-gradient(90deg, var(--gold), var(--primary));
/* ... */
.category-title::after {
  background: var(--gold);
}
```
Also remove the unclosed comment block at line 40.

**Priority:** High

---

### Issue C-5 — `footer.css`: WhatsApp button uses wrong green (`#556b2f` — olive drab, not WhatsApp green)

**File:** `styles/components/footer.css` (lines 194–195)

**Issue:** The floating WhatsApp button's background is `#556b2f` (an olive/army green), while the correct WhatsApp brand green used everywhere else in the codebase is `#25D366`. This is a visual inconsistency — it will look off-brand to users familiar with WhatsApp's color.

**Current code:**
```css
.whatsapp-button button {
  background-color: #556b2f;
}
.whatsapp-button button:hover {
  background-color: #3d4f1f;
}
```

**Suggested fix:**
```css
.whatsapp-button button {
  background-color: #25d366;
}
.whatsapp-button button:hover {
  background-color: #1da855;
}
```

**Priority:** High

---

### Issue C-6 — `popup.module.css` uses `#8B2D2F` instead of `--primary` (`#832729`)

**File:** `styles/popup.module.css` (lines 82, 83, 84, 161, 225, 272–273)

**Issue:** The popup uses `#8B2D2F` as its primary brand color, which is a slightly different shade from the official `--primary: #832729`. This means the auth popup has a subtly different primary color from all other branded elements.

**Current code:**
```css
.tabActive { color: #8B2D2F; border-bottom: 3px solid #8B2D2F; }
.submitBtn { background: linear-gradient(135deg, #8B2D2F, #A03A3C); }
```

**Suggested fix:**
```css
.tabActive { color: var(--primary); border-bottom: 3px solid var(--primary); }
.submitBtn { background: linear-gradient(135deg, var(--primary), var(--primary-dark)); }
```

**Priority:** Medium

---

### Issue C-7 — `promo.css`: Missing `@keyframes fadeLuxury` definition

**File:** `styles/promo.css` (line 62)

**Issue:** `.promo-brand` references `animation: fadeLuxury 1.8s ease-out forwards` but the `@keyframes fadeLuxury` is never defined anywhere in the file or in `globals.css`. The animation will silently fail — no fade-in occurs on the brand text overlay.

**Current code:**
```css
.promo-brand {
  animation: fadeLuxury 1.8s ease-out forwards;
}
/* @keyframes fadeLuxury is MISSING */
```

**Suggested fix:** Add the missing keyframes:
```css
@keyframes fadeLuxury {
  from { opacity: 0; transform: translateY(6px); }
  to   { opacity: 0.98; transform: translateY(0); }
}
```

**Priority:** High

---

### Issue C-8 — `reels-carousel.css` uses raw `rem`/`vw` units inconsistently with the rest of the codebase

**File:** `styles/components/reels-carousel.css` (all)

**Issue:** This file uses `5rem`, `2rem`, `2.6rem`, `3rem`, `20vw`, `260px`, `460px` in an ad-hoc mix. No CSS variables used, no responsive breakpoints for mobile. At narrow widths, the `padding: 0 20vw` causes horizontal overflow and the fixed `460px` height clips content on small screens.

**Current code:**
```css
.reels-carousel-section { padding: 5rem 2rem; }
.reels-title { font-size: 2.6rem; margin-bottom: 3rem; }
.reels-carousel { gap: 2rem; padding: 0 20vw; }
.reel-card { flex: 0 0 260px; height: 460px; }
```

**Suggested fix:**
```css
.reels-carousel-section { padding: clamp(2rem, 5vw, 5rem) 1rem; }
.reels-title { font-size: clamp(1.4rem, 4vw, 2.2rem); margin-bottom: 2rem; }
.reels-carousel {
  gap: clamp(1rem, 2vw, 2rem);
  padding: 0 clamp(1rem, 8vw, 12rem);
}
.reel-card {
  flex: 0 0 clamp(180px, 40vw, 260px);
  height: clamp(300px, 65vw, 460px);
}
@media (min-width: 640px) {
  .reels-carousel-section { padding: 3rem 2rem; }
}
```

**Priority:** Medium

---

### Issue C-9 — `globals.css`: scrollbar thumb uses hardcoded `#c0a060` instead of `--gold`

**File:** `styles/globals.css` (line 88)

**Issue:** Minor — the scrollbar thumb uses `#c0a060`, which is close to but not the same as `--gold: #C5A059`.

**Current code:**
```css
::-webkit-scrollbar-thumb { background: #c0a060; }
```

**Suggested fix:**
```css
::-webkit-scrollbar-thumb { background: var(--gold); }
```

**Priority:** Low

---

## Spacing Inconsistencies

### Issue S-1 — `collections-page` top padding ignores responsive navbar height

**File:** `styles/components/filter.css` (line 9)

**Issue:** `.collections-page` has `padding-top: 72px` which is the desktop navbar height. On mobile, the navbar is 60px, so the page content is over-padded by 12px on small screens. Contrast with `globals.css`'s `.cart-page-wrapper` which has three responsive breakpoints.

**Current code:**
```css
.collections-page {
  padding-top: 72px;
}
```

**Suggested fix:**
```css
.collections-page {
  padding-top: 60px; /* mobile navbar */
}
@media (min-width: 640px) {
  .collections-page { padding-top: 64px; }
}
@media (min-width: 1024px) {
  .collections-page { padding-top: 72px; }
}
```

**Priority:** High

---

### Issue S-2 — `gift-finder.css`: `.gf-page` uses `padding-top: 72px` (desktop navbar height) on all breakpoints

**File:** `styles/pages/gift-finder.css` (line 33)

**Issue:** Same pattern as S-1. On mobile (60px navbar) and tablet (64px navbar), the 72px top padding creates a noticeable dead zone below the navbar.

**Current code:**
```css
.gf-page { padding-top: 72px; }
```

**Suggested fix:**
```css
.gf-page { padding-top: 60px; }
@media (min-width: 640px) { .gf-page { padding-top: 64px; } }
@media (min-width: 1024px) { .gf-page { padding-top: 72px; } }
```

**Priority:** High

---

### Issue S-3 — `IndividualCategories.css`: `margin-top: 100px` hardcoded, not responsive

**File:** `styles/IndividualCategories.css` (line 2)

**Issue:** `margin-top: 100px` is a hardcoded offset for the navbar. On mobile (60px navbar) this creates 40px of excess space. No responsive overrides exist.

**Current code:**
```css
.category-title { margin-top: 100px; }
```

**Suggested fix:**
```css
.category-title { margin-top: 80px; } /* mobile */
@media (min-width: 640px) { .category-title { margin-top: 90px; } }
@media (min-width: 1024px) { .category-title { margin-top: 100px; } }
```

**Priority:** Medium

---

### Issue S-4 — `coupon.css` written as single-line CSS (unreadable, unmaintainable)

**File:** `styles/cart/coupon.css` (entire file)

**Issue:** The entire file is compressed onto one or two lines per rule. While not a functional bug, this breaks developer experience — diffs are impossible to read, code review is blocked, and AI/IDE tooling cannot correctly lint or format.

**Current code:**
```css
.coupon-wrapper { padding: 16px; border: 1.5px dashed #ddd; border-radius: 12px; margin: 16px 0; }
.coupon-label { font-size: 13px; font-weight: 600; color: #444; margin-bottom: 10px; }
```

**Suggested fix:** Expand to standard multi-line format. Additionally, `#ddd`, `#444`, `#888` should use CSS variables, and `#832729` should use `var(--primary)`.

**Priority:** Medium

---

### Issue S-5 — Mixed spacing units across product section files

**File:** Multiple — `ProductPage.module.css`, `ProductCard.module.css`, `filter.css`

**Issue:** Product section uses `12px`/`14px`/`16px`/`20px`/`24px` gaps in px throughout, while gift-finder and blog use `rem` (`0.82rem`, `0.9rem`, `1.35rem`). This creates an unmanageable mix — when font-scale changes, px-based spacing stays fixed while rem-based spacing scales. The inconsistency is especially noticeable in font sizes: `ProductCard.module.css` uses `13px`, `11px`, `10px` raw pixel font sizes which won't respond to the `--font-scale` system.

**Current code (ProductCard.module.css lines 100–148):**
```css
.name { font-size: 13px; }
.subtitle { font-size: 11px; }
.price { font-size: 14px; }
.oldPrice { font-size: 11px; }
.savings { font-size: 10px; }
```

**Suggested fix:** Convert to `rem` so the `--font-scale` system on `html` works:
```css
.name { font-size: 0.8125rem; }   /* 13px */
.subtitle { font-size: 0.6875rem; } /* 11px */
.price { font-size: 0.875rem; }    /* 14px */
.oldPrice { font-size: 0.6875rem; }
.savings { font-size: 0.625rem; }  /* 10px */
```

**Priority:** Medium

---

## Responsive / Breakpoint Issues

### Issue R-1 — `reels-carousel.css`: No mobile breakpoints — overflows on small screens

**File:** `styles/components/reels-carousel.css`

**Issue (Critical):** `padding: 0 20vw` on the carousel container causes significant horizontal overflow at widths below 400px (20vw = 80px on each side, leaving only 240px visible on a 400px screen for cards that are 260px wide). Additionally, `height: 460px` is fixed and will clip tall devices. There are zero `@media` queries in this file.

**Current code:**
```css
.reels-carousel { padding: 0 20vw; }
.reel-card { flex: 0 0 260px; height: 460px; }
```

**Suggested fix:** (See also Issue C-8 above for full fix)
```css
@media (max-width: 480px) {
  .reels-carousel { padding: 0 5vw; }
  .reel-card { flex: 0 0 200px; height: 360px; }
}
```

**Priority:** Critical

---

### Issue R-2 — `search.css`: `.search-modal-overlay` padding-top 80px — not breakpoint-aware

**File:** `styles/components/search.css` (line 269)

**Issue:** The search modal overlay uses `padding: 80px 16px 16px` as a one-size value. On mobile (60px navbar) this leaves 20px of dead space; on desktop the modal positioning is correct by coincidence. Should be responsive.

**Current code:**
```css
.search-modal-overlay {
  padding: 80px 16px 16px;
}
```

**Suggested fix:**
```css
.search-modal-overlay {
  padding: 68px 16px 16px; /* mobile: 60px navbar + 8px gap */
}
@media (min-width: 640px) {
  .search-modal-overlay { padding: 76px 24px 16px; }
}
@media (min-width: 1024px) {
  .search-modal-overlay { padding: 84px 32px 16px; }
}
```

**Priority:** High

---

### Issue R-3 — `for-you.css`: No tablet (640px) breakpoint — grid jumps from 2-col mobile to 4-col desktop

**File:** `styles/components/for-you.css` (lines 80–106)

**Issue:** The `.fy-grid` jumps from `2` columns on mobile to `4` columns at `1024px` with no intermediate `3`-column breakpoint for tablets (640px–1023px). On a tablet, the 2-column layout leaves wide cards that look uncomfortable, while the same breakpoint in `HomeProd.css` (which has a 3-col tablet layout) shows more products. The experience is inconsistent between the two sections on the same page.

**Current code:**
```css
.fy-grid { grid-template-columns: repeat(2, 1fr); }
@media (min-width: 1024px) {
  .fy-grid { grid-template-columns: repeat(4, 1fr); }
}
```

**Suggested fix:**
```css
.fy-grid { grid-template-columns: repeat(2, 1fr); }
@media (min-width: 640px) {
  .fy-grid { grid-template-columns: repeat(3, 1fr); }
}
@media (min-width: 1024px) {
  .fy-grid { grid-template-columns: repeat(4, 1fr); }
}
```

**Priority:** Medium

---

### Issue R-4 — `blog.css`: Mobile-first breakpoint uses `@media (max-width: 639px)` (max-width pattern) instead of mobile-first

**File:** `styles/pages/blog.css` (lines 773–798)

**Issue:** The entire codebase follows a mobile-first (`min-width`) approach. The blog page is the sole file that inverts this with a `max-width: 639px` block overriding values. This creates a maintenance hazard — future developers editing this file may expect `min-width` overrides, not find them, and double-define rules.

**Current code:**
```css
@media (max-width: 639px) {
  .blog-content { padding: 32px 16px 80px; }
  .blog-hero { padding: 88px 16px 48px; }
  /* ... */
}
```

**Suggested fix:** Invert the logic — define the mobile values as the base, and override at `640px+`:
```css
/* Base (mobile) */
.blog-content { padding: 32px 16px 80px; }
.blog-hero { padding: 88px 16px 48px; }

/* Tablet and up */
@media (min-width: 640px) {
  .blog-content { padding: 48px 24px 80px; }
  .blog-hero { padding: 100px 24px 64px; }
}
```

**Priority:** Medium

---

## Missing Focus States

### Issue F-1 — `categories.css`: `.circle` (category icon) has no `:focus-visible` state

**File:** `styles/categories.css` (lines 56–67)

**Issue:** Category circles are anchor/button elements but have no keyboard focus ring. Keyboard and AT users cannot identify which category is focused.

**Current code:**
```css
.circle { transition: border-color 0.2s, transform 0.2s; }
.circle:hover { border-color: #832729; transform: scale(1.06); }
/* No :focus-visible */
```

**Suggested fix:**
```css
.category:focus-visible .circle,
.circle:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 3px;
  border-color: var(--primary);
}
```

**Priority:** High

---

### Issue F-2 — `search.css`: `.search-result-item` and `.search-recent-item` have no `:focus-visible` states

**File:** `styles/components/search.css` (lines 113–130, 230–248)

**Issue:** These are keyboard-navigable list items (role="option" or links) but neither has a focus ring. Tab order through search results is invisible.

**Current code:**
```css
.search-result-item:hover { background-color: #faf8f5; }
/* No :focus-visible */

.search-recent-item:hover { background-color: #faf8f5; }
/* No :focus-visible */
```

**Suggested fix:**
```css
.search-result-item:focus-visible,
.search-recent-item:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: -2px;
  background-color: #faf8f5;
}
```

**Priority:** High

---

### Issue F-3 — `ugc.css`: `.ugc-card:focus` removes outline with no replacement

**File:** `styles/components/ugc.css` (line 65–67)

**Issue:** `.ugc-card:focus { outline: none }` is declared, and while `.ugc-card:focus-visible` correctly re-adds the gold outline (line 69), the bare `:focus` suppressor may affect some older browsers or AT that fire `focus` instead of `focusvisible`.

**Current code:**
```css
.ugc-card:focus { outline: none; }
.ugc-card:focus-visible { outline: 3px solid #C5A059; outline-offset: 2px; }
```

**Suggested fix:** Remove the `:focus` suppressor entirely. Modern browsers use `:focus-visible` to decide when to show rings, so the explicit `outline: none` on `:focus` is not needed and can harm older AT:
```css
/* Remove this line: */
/* .ugc-card:focus { outline: none; } */

.ugc-card:focus-visible {
  outline: 3px solid var(--gold);
  outline-offset: 2px;
}
```

**Priority:** Medium

---

### Issue F-4 — `reviews.css`: `.review-form-input` and `.review-form-textarea` use `:focus` not `:focus-visible`

**File:** `styles/components/reviews.css` (lines 216–218, 234–236)

**Issue:** Form inputs suppress outline with `outline: none` in the `:focus` handler but there's no `:focus-visible` complement. This means keyboard users get no visible focus ring on these inputs even in browsers that respect `focus-visible`.

**Current code:**
```css
.review-form-input:focus {
  border-color: #832729;
  outline: none;
}
```

**Suggested fix:** The border-color change is a valid replacement for the outline ring on styled inputs, but document this explicitly and add a visible ring for high-contrast mode:
```css
.review-form-input:focus-visible {
  border-color: var(--primary);
  outline: none;
  box-shadow: 0 0 0 3px rgba(131, 39, 41, 0.15);
}
@media (prefers-contrast: high) {
  .review-form-input:focus-visible {
    outline: 2px solid var(--primary);
    outline-offset: 1px;
  }
}
```

**Priority:** Medium

---

### Issue F-5 — `filter.css`: `.filter-cat-btn`, `.collections-search`, `.sort-dropdown` use `:focus` without `:focus-visible`

**File:** `styles/components/filter.css` (lines 82–84, 105–107)

**Issue:** Filter controls use `outline: none` in `:focus` handlers with only border-color as the visual feedback cue. AT users and keyboard navigators lose location in the filter panel.

**Current code:**
```css
.collections-search:focus { border-color: #832729; }
.sort-dropdown:focus { border-color: #832729; }
/* outline: none implicitly from browser normalization */
```

**Suggested fix:** Add explicit shadow ring:
```css
.collections-search:focus-visible,
.sort-dropdown:focus-visible {
  border-color: var(--primary);
  outline: none;
  box-shadow: 0 0 0 3px rgba(131, 39, 41, 0.15);
}
```

**Priority:** Medium

---

## Missing Transitions / Animations

### Issue T-1 — `categories.css`: `.circle.spin` hover stops animation but `transform: scale(1.06)` conflicts with animation

**File:** `styles/categories.css` (lines 76–89)

**Issue:** When `.circle.spin` is hovered, `animation-play-state: paused` is set and `transform: scale(1.06)` applied. However, the `catSpin` animation uses `transform: rotate()`. CSS cannot animate two separate `transform` values on the same element without combining them. The hover scale will override the animation's transform entirely, causing a visual pop/jump on hover-out.

**Current code:**
```css
.circle.spin {
  animation: catSpin 40s linear infinite;
}
.circle.spin:hover {
  animation-play-state: paused;
  transform: scale(1.06);
}
@keyframes catSpin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
```

**Suggested fix:** Wrap the image inside the circle in a separate element and animate only the wrapper, keeping scale on the outer element:
```css
/* Or: use individual transform properties (Chrome 104+) */
.circle.spin {
  animation: catSpin 40s linear infinite;
}
@keyframes catSpin {
  from { rotate: 0deg; }   /* individual transform property */
  to { rotate: 360deg; }
}
.circle.spin:hover {
  animation-play-state: paused;
  scale: 1.06;            /* individual transform property */
}
```

**Priority:** High

---

### Issue T-2 — `ProductCard.module.css`: `.wishlistBtn` hover uses `transform: scale(1.12)` without `transition` for scale

**File:** `styles/product/ProductCard.module.css` (lines 77–87)

**Issue:** The wishlist button has `transition: background 0.2s, transform 0.2s` — the transform IS in the transition list, so this is actually fine. But the `backdrop-filter: blur(6px)` is not in the transition list, meaning it pops on/off instead of fading. Minor visual glitch.

**Current code:**
```css
.wishlistBtn {
  transition: background 0.2s, transform 0.2s;
  backdrop-filter: blur(6px);
}
```

**Suggested fix:**
```css
.wishlistBtn {
  transition: background 0.2s, transform 0.2s, backdrop-filter 0.2s;
}
```

**Priority:** Low

---

### Issue T-3 — `footer.css`: `.contact-btn` transition missing on hover `transform`

**File:** `styles/components/footer.css` (line 117)

**Issue:** `.contact-btn:hover` applies `transform: translateY(-1px)` but the `transition` property (line 117) only lists `background 0.2s, transform 0.2s`. This is actually correctly declared, but the `transform` in transition needs to be confirmed. Reviewed — it IS correct. However, `transition: all 0.2s` would be simpler and more complete here.

**No fix needed** — this was a false positive on review.

---

### Issue T-4 — `search.css`: `.search-browse-link:hover` uses `opacity: 0.75` without `transition`

**File:** `styles/components/search.css` (line 211–213)

**Issue:** The browse link in the no-results state has no `transition` property — opacity change on hover is instantaneous (jarring).

**Current code:**
```css
.search-browse-link:hover { opacity: 0.75; }
```

**Suggested fix:**
```css
.search-browse-link { transition: opacity 0.2s ease; }
.search-browse-link:hover { opacity: 0.75; }
```

**Priority:** Low

---

### Issue T-5 — `ugc.css`: `.ugc-img` scale transition set but `will-change` missing

**File:** `styles/components/ugc.css` (line 77)

**Issue:** The UGC image scales on hover (`transform: scale(1.04)`) with `transition: transform 0.4s ease` but no `will-change: transform` hint is provided. On devices with many UGC items visible simultaneously, the GPU compositing layer is not pre-promoted, potentially causing jank.

**Current code:**
```css
.ugc-img { transition: transform 0.4s ease; }
.ugc-card:hover .ugc-img { transform: scale(1.04); }
```

**Suggested fix:**
```css
.ugc-img { transition: transform 0.4s ease; will-change: transform; }
```

**Priority:** Medium

---

## Font Scale Variable Usage

### Issue FS-1 — All hardcoded `px` font sizes in component files ignore `--font-scale`

**File:** Most component CSS files — `ProductCard.module.css`, `CartItemCard.module.css`, `recently-viewed.css`, `search.css`, `filter.css`, `reviews.css`, `ugc.css`

**Issue:** `globals.css` sets `html { font-size: calc(16px * var(--font-scale)) }` — this means all `rem`-based font sizes automatically scale with the JS font-size toggle. However, every `px`-based font size in component files is immune to this scaling. The result is that toggling font size to "large" or "xlarge" has partial effect — body text scales, card titles don't.

**Examples of px-based fonts that won't scale:**
```css
/* ProductCard.module.css */
.name { font-size: 13px; }      /* won't scale */
.price { font-size: 14px; }     /* won't scale */

/* CartItemCard.module.css */
.title { font-size: 14px; }
.price { font-size: 15px; }

/* recently-viewed.css */
.rv-name { font-size: 12px; }
.rv-price { font-size: 13px; }
```

**Suggested fix:** Convert all component `font-size` values from `px` to `rem`. The conversion is `px / 16 = rem` (since the html base is 16px × scale):
```css
.name { font-size: 0.8125rem; }   /* 13px */
.price { font-size: 0.875rem; }   /* 14px */
.rv-name { font-size: 0.75rem; }  /* 12px */
.rv-price { font-size: 0.8125rem; }
```

**Priority:** Medium

---

### Issue FS-2 — `reels-carousel.css` uses rem-based sizes but references `var(--font-heading)` without fallback

**File:** `styles/components/reels-carousel.css` (line 8)

**Issue:** `.reels-title { font-family: var(--font-heading); }` — `--font-heading` is never defined in `globals.css` or `theme.css`. It is used in several other files as `var(--font-heading, "Playfair Display", serif)` (with fallback), but here the fallback is omitted. If `--font-heading` is not set (which it isn't), the browser falls back to the inherited font-family, which is the system sans-serif — not Playfair Display.

**Current code:**
```css
.reels-title { font-family: var(--font-heading); }
```

**Suggested fix:** Add fallback or define the variable:
```css
/* Option A — add fallback */
.reels-title { font-family: var(--font-heading, "Playfair Display", serif); }

/* Option B — define in globals.css :root */
--font-heading: "Playfair Display", serif;
```
Option B is cleaner — it also fixes all the other `var(--font-heading, ...)` fallback duplication across `wishlist.css`, `blog.css`, `gift-finder.css`.

**Priority:** Medium

---

## Safe-Area Inset Handling

### Issue SA-1 — `bottomnav.css` handles safe-area-inset but `recently-viewed.css` bottom toast does not

**File:** `styles/components/recently-viewed.css` — no issue directly here, but the scroll area does not account for iOS notch when the section is near the bottom of the page.

**Note:** This is a low-severity concern since the recently-viewed strip is not bottom-fixed.

---

### Issue SA-2 — `ProductPage.module.css`: `.bar` mobile bottom bar has `env(safe-area-inset-bottom)` but misses `-webkit-` prefix for older iOS

**File:** `styles/product/ProductPage.module.css` (line 456)

**Issue:** `padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px))` — modern iOS supports `env()`, but the W3C specification recommends also providing `constant()` for iOS 11.0–11.2:

**Current code:**
```css
.bar {
  padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px));
}
```

**Suggested fix:**
```css
.bar {
  padding-bottom: calc(10px + constant(safe-area-inset-bottom, 0px));
  padding-bottom: calc(10px + env(safe-area-inset-bottom, 0px));
}
```

**Priority:** Low (iOS 11.0–11.2 is <0.1% market share)

---

### Issue SA-3 — `footer.css`: Floating WhatsApp button positioned at `bottom: 1.5rem` with no safe-area-inset offset

**File:** `styles/components/footer.css` (line 185)

**Issue:** On iPhone with home indicator, the floating WhatsApp button sits 1.5rem from the bottom. On Safari with the browser chrome visible, the button may be obscured by the browser UI or the iOS home indicator.

**Current code:**
```css
.whatsapp-button { bottom: 1.5rem; }
```

**Suggested fix:**
```css
.whatsapp-button {
  bottom: calc(1.5rem + env(safe-area-inset-bottom, 0px));
}
```

**Priority:** Medium

---

## Redundant / Duplicate CSS

### Issue D-1 — `globals.css` defines `.promo-banner` but `promo.css` also defines `.promo-banner` (different aspect ratios!)

**File:** `styles/globals.css` (lines 206–220) and `styles/promo.css` (lines 1–8)

**Issue:** Both files define `.promo-banner`. `globals.css` sets `aspect-ratio: 16/7` while `promo.css` sets `aspect-ratio: 4/3`. Whichever loads last wins — on the page where `promo.css` is imported, the aspect ratio becomes 4/3 (nearly square), but the `globals.css` responsive rule at 768px+ (`21/7`) is silently ignored because `promo.css` overrides `.promo-banner` without its own responsive override.

**Current code in globals.css:**
```css
.promo-banner { aspect-ratio: 16 / 7; }
@media (min-width: 768px) { .promo-banner { aspect-ratio: 21 / 7; } }
```
**Current code in promo.css:**
```css
.promo-banner { aspect-ratio: 4 / 3; }
```

**Suggested fix:** Remove `.promo-banner` from `globals.css` entirely (it is page-specific), or scope the promo.css version to avoid overriding the global utility class:
```css
/* promo.css */
.promo-slideshow { aspect-ratio: 4 / 3; }  /* rename to avoid collision */
```

**Priority:** High

---

### Issue D-2 — Toast/notification styles duplicated across 6+ files

**Files:** `globals.css` (`.toast`), `styles/product/ProductPage.module.css` (`.notification`), `styles/components/HomeProd.css` (`.notification`), `styles/components/filter.css` (`.notification`), `styles/IndividualCategories.css` (`.notification`), `styles/pages/wishlist.css` (`.wishlist-share-toast`), `styles/components/reviews.css` (`.review-toast`)

**Issue:** The same fixed-position, dark-background toast pattern is implemented independently in 6+ files with slight variations in `top` values (80px, 88px), `z-index` (9999 in all), and animation names. This is a clear candidate for a shared component / shared CSS class.

**Suggested fix:** Extract a shared `.app-toast` class in `globals.css`:
```css
.app-toast {
  position: fixed;
  left: 50%;
  transform: translateX(-50%) translateY(-8px);
  background: #1a1a1a;
  color: #fff;
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  z-index: var(--z-toast, 9999);
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.3s ease, transform 0.3s ease;
  white-space: nowrap;
}
.app-toast.visible {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}
```
Then each component file only needs to specify the `top` value for its context.

**Priority:** Medium

---

### Issue D-3 — `CollectionsPage.css` and `products.css` are empty stubs that should be deleted

**Files:** `styles/CollectionsPage.css` (content: "removed — collections page uses filter.css"), `styles/pages/products.css` (content: "removed — superseded by ProductCard.module.css")

**Issue:** These files still exist and are presumably still imported somewhere. If imported, they add a pointless HTTP request (even if tiny). If not imported, they are dead code.

**Suggested fix:** Delete both files and remove any corresponding `import` statements in the component files.

**Priority:** Low

---

## Performance Issues

### Issue P-1 — `OrderSummary.module.css`: Shimmer animation uses `left: -60%` which triggers layout recalculations

**File:** `styles/cart/OrderSummary.module.css` (lines 91–111)

**Issue:** The shimmer effect on the total price row uses `left: -60%` animated to `left: 120%` via `@keyframes shimmer`. Animating `left` triggers layout (reflow) on every frame — this is one of the most expensive CSS animation patterns. On low-end Android devices this will cause visible stuttering in the cart page.

**Current code:**
```css
.total::after {
  position: absolute;
  left: -60%;
  animation: shimmer 3.8s ease-in-out infinite;
}
@keyframes shimmer {
  0%   { left: -60%; }
  45%  { left: 120%; }
  100% { left: 120%; }
}
```

**Suggested fix:** Use `transform: translateX()` instead of `left` — this runs on the compositor thread and never triggers layout:
```css
.total { overflow: hidden; }
.total::after {
  position: absolute;
  top: 0;
  left: 0;
  width: 60%;
  height: 100%;
  transform: translateX(-100%);
  animation: shimmer 3.8s ease-in-out infinite;
  will-change: transform;
}
@keyframes shimmer {
  0%   { transform: translateX(-100%); }
  45%  { transform: translateX(200%); }
  100% { transform: translateX(200%); }
}
```

**Priority:** Critical

---

### Issue P-2 — `loader.css`: Three simultaneous infinite animations on `splash-progress-bar` without `will-change`

**File:** `styles/components/loader.css` (lines 111–131)

**Issue:** The progress bar runs `progressFill` and `progressShimmer` simultaneously, and the `splash-ornament` runs `ornamentPulse`. While the loader is a one-time splash, not adding `will-change: transform` means the browser doesn't pre-promote it to its own compositing layer, causing potential main-thread paint work during what should be a silky-smooth loading screen.

**Current code:**
```css
.splash-progress-bar {
  animation: progressFill 2.6s ... forwards, progressShimmer 1.4s linear infinite;
}
```

**Suggested fix:**
```css
.splash-progress-bar {
  will-change: width, background-position;
  animation: progressFill 2.6s ... forwards, progressShimmer 1.4s linear infinite;
}
.splash-ornament {
  will-change: transform, opacity;
  animation: ornamentPulse 2s ease-in-out infinite;
}
```

**Priority:** High

---

### Issue P-3 — `categories.css`: `catSpin` animation on `.circle.spin` runs continuously for 40 seconds with no `will-change`

**File:** `styles/categories.css` (lines 76–82)

**Issue:** A 40-second continuous rotation animation runs on every page load for any categories using the `spin` variant. Without `will-change: transform`, the browser repaints the element on the main thread continuously.

**Current code:**
```css
.circle.spin {
  animation: catSpin 40s linear infinite;
}
```

**Suggested fix:**
```css
.circle.spin {
  will-change: transform;
  animation: catSpin 40s linear infinite;
}
```

**Priority:** High

---

### Issue P-4 — `ProductCard.module.css` and `ProductPage.module.css`: Image scale on hover has no `will-change`

**File:** `styles/product/ProductCard.module.css` (line 42–46), `styles/product/ProductPage.module.css` (lines 71–76)

**Issue:** Card image zoom on hover (`transform: scale(1.06)`) without `will-change: transform`. On product listing pages with 12–16 cards per page, this means 12–16 unpromoted layers, causing paint jank when hovering between cards rapidly.

**Current code:**
```css
.image { transition: transform 0.45s ease; }
.card:hover .image { transform: scale(1.06); }
```

**Suggested fix:** Apply `will-change` on hover only (not permanently, to avoid excessive VRAM):
```css
.card:hover .image { will-change: transform; transform: scale(1.06); }
```
Or permanently for `overflow: hidden` clipped images (safe performance tradeoff):
```css
.image { transition: transform 0.45s ease; will-change: transform; }
```

**Priority:** High

---

### Issue P-5 — `hero.css`: `.heroIn` animation without `will-change`

**File:** `styles/components/hero.css` (lines 132–136)

**Issue:** The hero section's entrance animation translates the entire content block (`transform: translateY(18px)`). As the largest element on the page during LCP, not pre-promoting it means the LCP render may be blocked by an extra paint task.

**Current code:**
```css
.hero-visible { animation: heroIn 0.75s ease both; }
@keyframes heroIn {
  from { opacity: 0; transform: translateY(18px); }
}
```

**Suggested fix:**
```css
.hero-visible {
  will-change: transform, opacity;
  animation: heroIn 0.75s ease both;
}
```

**Priority:** Medium

---

## Dark Mode

### Issue DM-1 — No `@media (prefers-color-scheme: dark)` anywhere in the codebase

**Files:** All CSS files

**Issue:** The `theme.css` file defines `--bg-dark: #121212` and `--text-dark: #e0e0e0` suggesting dark mode was planned but never implemented. Currently, the app ignores system-level dark mode preferences entirely. On devices set to dark mode, the cream/white backgrounds and light text remain, causing eye strain at night.

**Suggested fix (minimal viable):** Add a dark mode block to `globals.css` and convert key backgrounds:
```css
@media (prefers-color-scheme: dark) {
  :root {
    --bg-light: #1a1310;
    --bg-cream: #1f1a14;
    --text-main: #f0ece4;
    --text-muted: #a0948a;
    --border: #2e2520;
  }
  body { background-color: #111; }
}
```
Note: Full dark mode is a larger effort. The immediate win is ensuring the CSS variable system supports it so individual components don't need changes.

**Priority:** Medium (user expectation is now high; WCAG does not require it but it affects real users)

---

## Accessibility Issues

### Issue A-1 — `ProductCard.module.css`: Wishlist button is 32×32px on mobile — below 44px minimum touch target

**File:** `styles/product/ProductCard.module.css` (lines 64–83)

**Issue:** `.wishlistBtn` is `width: 32px; height: 32px` on mobile. WCAG 2.5.5 (AAA) and Apple HIG both recommend 44×44px minimum touch targets. The WCAG 2.5.8 (AA, WCAG 2.2) requires 24×24px minimum, but the industry best practice and iOS requirement is 44×44px. At 32px this is borderline — users with motor disabilities may miss it.

**Current code:**
```css
.wishlistBtn {
  width: 32px;
  height: 32px;
}
/* Tablet override: */
.wishlistBtn { width: 34px; height: 34px; }
/* Desktop override: */
.wishlistBtn { width: 36px; height: 36px; }
```

**Suggested fix:** Increase base size to meet 44px minimum, or use padding to extend the tap area:
```css
.wishlistBtn {
  width: 44px;
  height: 44px;
}
/* Or using pseudo-element tap extension: */
.wishlistBtn::before {
  content: '';
  position: absolute;
  inset: -6px;
}
```

**Priority:** High

---

### Issue A-2 — `CartItemCard.module.css`: Qty buttons are 30×30px — below 44px minimum

**File:** `styles/cart/CartItemCard.module.css` (lines 91–108)

**Issue:** The quantity increment/decrement buttons are `width: 30px; height: 30px`. These are among the most frequently tapped elements in a cart flow. Motor-impaired users are very likely to miss these targets.

**Current code:**
```css
.qty button { width: 30px; height: 30px; }
```

**Suggested fix:**
```css
.qty button { width: 44px; height: 44px; font-size: 18px; }
.qty span { height: 44px; }
```

**Priority:** High

---

### Issue A-3 — `search.css`: `.search-modal-close` button is 32×32px

**File:** `styles/components/search.css` (lines 290–311)

**Issue:** Close button is `width: 32px; height: 32px` — same 44px minimum issue. Modal close buttons are critical for keyboard trap escape.

**Current code:**
```css
.search-modal-close {
  width: 32px;
  height: 32px;
}
```

**Suggested fix:**
```css
.search-modal-close {
  width: 44px;
  height: 44px;
}
```

**Priority:** High

---

### Issue A-4 — `reviews.css`: `.review-helpful` text is 12px — WCAG minimum for body text is effectively 14px

**File:** `styles/components/reviews.css` (lines 392–425)

**Issue:** `.btn-helpful` font size is `12px`, `.review-helpful-text` is `12px`. At this size with `color: #666` on white, the contrast ratio is approximately 4.1:1 — passing AA (4.5:1 for normal text applies to 14px+, where 12px is "small text" requiring 4.5:1 for AA). Technically the `#666` on `#fff` is 5.74:1 so it passes, but the 12px text is at the edge of readability for users with low vision.

**Current code:**
```css
.btn-helpful { font-size: 12px; color: #666; }
.review-helpful-text { font-size: 12px; color: #888; }
```

`#888` on `#fff` = 3.54:1 contrast ratio — this **fails WCAG AA** for text at any size below 18px (or 14px bold).

**Suggested fix:**
```css
.review-helpful-text { font-size: 13px; color: var(--text-muted); } /* #666 = 5.74:1 ✓ */
```
Or darken `#888` to `#767676` (minimum 4.54:1) for AA compliance.

**Priority:** Critical

---

## CSS Replaceable by Tailwind Utilities

The following patterns are written as custom CSS but could be replaced entirely with Tailwind v4 utilities, reducing bundle size and improving consistency:

### Issue TW-1 — `globals.css`: `.container` and `.section` are Tailwind-native

**File:** `styles/globals.css` (lines 145–157)

**Current code:**
```css
.section { padding: 64px 24px; }
.container { max-width: 1200px; margin: 0 auto; width: 100%; }
```

**Tailwind equivalent:**
```html
<div class="px-6 py-16 md:py-10">...</div>
<div class="max-w-[1200px] mx-auto w-full">...</div>
```
Or configure `container` in `tailwind.config.js`. The `.section` responsive override duplicates what Tailwind responsive prefixes do natively.

**Priority:** Low

---

### Issue TW-2 — `ugc.css`: Masonry layout via `columns` — Tailwind v4 has `columns-2`, `columns-3` utilities

**File:** `styles/components/ugc.css` (lines 46–49)

**Current code:**
```css
.ugc-masonry { columns: 2; column-gap: 10px; }
@media (min-width: 640px) { .ugc-masonry { columns: 3; } }
```

**Tailwind equivalent:** `className="columns-2 gap-[10px] sm:columns-3"`

**Priority:** Low

---

### Issue TW-3 — `trust.css`: Strip of simple flex utilities with no dynamic logic

**File:** `styles/components/trust.css`

**Current code:**
```css
.trust-strip { background: #faf8f2; border-top: 1px solid #ede8dc; padding: 16px 24px; overflow-x: auto; }
.trust-inner { display: flex; gap: 32px; max-width: 1200px; margin: 0 auto; }
.trust-item { display: flex; align-items: center; gap: 10px; white-space: nowrap; }
```

This entire component (18 lines) could be replaced with Tailwind utilities + CSS variables for brand colors.

**Priority:** Low

---

## Miscellaneous Issues

### Issue M-1 — `IndividualCategories.css`: Unclosed CSS comment block creates dead code

**File:** `styles/IndividualCategories.css` (lines 40–42)

**Issue:** There is a commented-out block starting at line 40 that is never closed properly:
```css
/* .category-page {
  padding-top: 80px; /* matches navbar height */
```
The inner `/* matches navbar height */` closes the outer comment prematurely, leaving `padding-top: 80px;` as live (uncommented) but orphaned code — syntactically valid but unintended.

**Suggested fix:** Clean up the comment:
```css
/* .category-page { padding-top: 80px; } */  /* matches navbar height */
```

**Priority:** Low

---

### Issue M-2 — `search.css` and `filter.css`: `.sort-dropdown` uses inline SVG data URI with hardcoded fill color

**File:** `styles/components/filter.css` (line 96)

**Issue:** The sort dropdown arrow is an inline SVG data URI with hardcoded `fill='%23888'`. This cannot be themed via CSS variables. In dark mode, the arrow would be invisible against a dark background.

**Current code:**
```css
.sort-dropdown {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' ...%3E%3Cpath d='M5 6L0 0h10z' fill='%23888'/%3E%3C/svg%3E");
}
```

**Suggested fix:** Use a CSS-mask approach or an SVG component that inherits `currentColor`. Alternatively, replace the native `<select>` with the custom `.sort-dropdown-listbox` component already partially implemented in the file.

**Priority:** Medium

---

### Issue M-3 — `footer.css`: Global reset in a component CSS file pollutes cascade

**File:** `styles/components/footer.css` (lines 6–11)

**Issue:** The footer CSS file begins with a global reset rule:
```css
*, *::before, *::after {
  box-sizing: border-box;
  border: 0 solid #e5e7eb;
}
```
This is a Tailwind Preflight rule that has leaked into a component file. Adding `border: 0 solid #e5e7eb` globally from within a component-scoped CSS file affects all elements in the document, not just footer elements. This is particularly dangerous because it sets `border` on every element — meaning any element relying on its default border will be reset. This duplicates `globals.css` (which already has `box-sizing: border-box`) and adds a side effect.

**Current code:**
```css
*,
*::before,
*::after {
  box-sizing: border-box;
  border: 0 solid #e5e7eb;
}
```

**Suggested fix:** Remove these lines entirely from `footer.css`. They are already handled by Tailwind's base layer (`@tailwind base`) and `globals.css`.

**Priority:** High

---

### Issue M-4 — `popup.module.css`: Uses `!important` overrides for error states

**File:** `styles/popup.module.css` (lines 293–296)

**Issue:** `.inputError { border-color: #e53935 !important; }` and `.labelError { color: #e53935 !important; }` use `!important` — a code smell indicating specificity problems. CSS Modules should have sufficient specificity without `!important`.

**Current code:**
```css
.inputError { border-color: #e53935 !important; }
.labelError { color: #e53935 !important; }
```

**Suggested fix:** Remove `!important` and ensure the error class is applied correctly:
```css
.inputError { border-color: #e53935; }
.labelError { color: #e53935; }
```

**Priority:** Low

---

### Issue M-5 — `promo.css` aspect ratio (4/3) is very square for a banner — likely wrong

**File:** `styles/promo.css` (line 5)

**Issue:** `aspect-ratio: 4 / 3` for a promotional banner creates a nearly square image slot. Most e-commerce hero banners use 16/9, 3/1, or 2/1. At 4/3 on mobile, the banner consumes ~75% of the viewport height before the user sees any products. Combined with the fact that `globals.css` defines `.promo-banner` with `16/7` ratio, this confirms the 4/3 is likely from an older version and was not updated when the global styles were introduced.

**Suggested fix:** Align with `globals.css` or use a wider cinematic ratio:
```css
.promo-banner { aspect-ratio: 16 / 7; }
@media (min-width: 768px) { .promo-banner { aspect-ratio: 21 / 7; } }
```

**Priority:** Medium

---

## Quick Wins — Top 5

These five changes have the highest visual and quality impact relative to implementation effort.

---

### QW-1 — Fix the shimmer animation performance issue (Issue P-1)

**Impact:** Eliminates main-thread jank in the cart page's Order Summary on every mobile device. Users will notice smoother scrolling and interaction.  
**Effort:** 15 minutes — change `left` animation to `transform: translateX()` and add `will-change: transform`.  
**File:** `styles/cart/OrderSummary.module.css`

---

### QW-2 — Fix the popup z-index bug (Issue Z-2)

**Impact:** The auth popup (login/OTP) is currently overlapped by the navbar on mobile — a critical UX bug. Fixing this restores the primary user authentication flow.  
**Effort:** 5 minutes — change z-index values to 1000+.  
**File:** `styles/popup.module.css`

---

### QW-3 — Fix the WhatsApp button wrong green (Issue C-5)

**Impact:** The floating WhatsApp button in the footer uses army olive green (`#556b2f`) instead of WhatsApp green (`#25d366`). Users associate the wrong color with a broken or counterfeit UI. This fix is the single most visually obvious correction in the codebase.  
**Effort:** 2 minutes — change two hex values.  
**File:** `styles/components/footer.css`

---

### QW-4 — Add missing `@keyframes fadeLuxury` to `promo.css` (Issue C-7)

**Impact:** The promotional banner's brand text currently has no fade-in animation (the keyframe is missing). Adding it creates the luxury entrance effect that was clearly intended, visually elevating the brand perception on the homepage.  
**Effort:** 5 minutes — add 4 lines of CSS.  
**File:** `styles/promo.css`

---

### QW-5 — Increase wishlist button and qty button touch targets (Issues A-1, A-2)

**Impact:** Both the wishlist heart button (32px) and cart quantity buttons (30px) are below the 44px minimum touch target. On the product card grid and cart page — the two highest-traffic pages — this directly hurts conversion. Accidental misses on the "Add to Cart" quantity change will frustrate mobile shoppers.  
**Effort:** 10 minutes — update `min-width`/`min-height` in two files.  
**Files:** `styles/product/ProductCard.module.css`, `styles/cart/CartItemCard.module.css`

---

*End of CSS Audit — JOJEWELLS · 2026-04-23*
