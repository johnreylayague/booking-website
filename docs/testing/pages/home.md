# Home Page

**URL:** `/`

**Purpose:** Public court browsing homepage.

## Elements

| Element | Selector | Notes |
|---------|----------|-------|
| Page heading | `h1:has-text('Find Your Court')` | Always visible |
| Subtitle | `text=Metro Manila` | Context text |
| Stats bar | 4 stat cards in grid | Courts, Venues, Sports, Avg Rating |
| Court cards | `[href^="/courts/"]` | Links to court detail |
| Stats values | `.text-2xl.font-bold` | Numerical counts |

## Available Actions

- **Browse courts** — scroll and view court cards
- **Navigate to court** — click any court card → `/courts/[id]`

## Navigation

- **From:** Any page via logo/sidebar
- **To:** `/courts/[id]` via court card click

## Expected

- Heading visible
- Stats bar shows 4 items
- Court cards present (if courts exist in DB)
- Empty state shown if no courts: `text=No courts found`

## Validation Checklist

- [ ] Page loads without crash
- [ ] Heading visible
- [ ] Stats bar visible with 4 cards
- [ ] Court cards visible (or empty state)
- [ ] No console errors
