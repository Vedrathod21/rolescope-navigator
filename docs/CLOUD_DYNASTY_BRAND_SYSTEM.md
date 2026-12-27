# CLOUD DYNASTY — Permanent Brand Architecture & Design System

**Tagline**: *Beyond Boundaries, Beyond Time.*  
**Brand Signature**: *Built on Vision, United by Purpose, Defined by Infinity.*  
**Philosophy**: *Infinite Possibilities, One Eternal Dynasty.*

---

## 01. The Celestial Sovereignty Palette

| Colour | HEX | Role |
| :--- | :--- | :--- |
| Infinite Black | `#030509` | Primary canvas & depth |
| Midnight Navy | `#080F1D` | Glass surfaces & navigation shell |
| Surface Navy | `#101827` | Elevated cards & dialogs |
| Cloud Silver | `#D9E0E8` | Intelligence, secondary headings |
| Eternal Ivory | `#F4F3EF` | Primary text & The Light Realm band |
| Royal Platinum | `#AAB7C8` | Structural rules, subtle borders |
| Dynasty Gold | `#C8A96B` | Selective prestige accent |
| Cosmic Blue | `#315D91` | Infinity gradient & atmosphere |
| Nebula Violet | `#6550A0` | Subtle atmospheric glow |

## 02. Typography — The Dynasty Voice

- **Primary Headings**: `Cormorant Garamond` (`--cd-heading`)
- **Display & Italic Accents**: `Instrument Serif` (`--cd-display`)
- **Body Copy**: `Manrope` (`--cd-body`)
- **Navigation**: `Space Grotesk` (`--cd-nav`)
- **Technical Labels**: `IBM Plex Mono` (`--cd-label`)

## 03. Signature Implementation Map

- **Tokens & Theme**: `src/styles.css` (`:root` variables, `.cd-glass`, `.cd-header-glass`, `.cd-sidebar-glass`, `.cd-btn-metallic`, `.cd-btn-gold`, `.cd-light-realm`, `.cd-progress-track`).
- **Original Emblem**: `src/components/DynastyEmblem.tsx` (concentric meridian rings, sovereign diamond, infinity cross-star with slow orbit respecting `prefers-reduced-motion`).
- **Application Shell**: `src/App.tsx` (transparent Midnight Glass header, celestial scroll progress indicator, Space Grotesk sidebar, monumental Cloud Dynasty footer).
- **Seven Pillars & Light Realm**: `src/components/DashboardView.tsx` (**01 · The Entrance**, **02 · Governance Overview**, **05 · The Light Realm**, **03 · The Ecosystem**).
- **Global Typography Loader**: `index.html`.
