# Code Format

## Overview

This document is the single home for code format and style conventions used across the project. Add new rules as numbered sections below so the team has one place to look for formatting decisions.

---

## 1. JSX `.map()` Callbacks — Always Use Explicit `return`

### Rule

When using `.map()` (or other array methods like `.filter()`, `.flatMap()`) to render JSX, always use a **block-body** arrow function with an explicit `return` statement. Never use the concise-body implicit-return form.

### ❌ Don't — implicit return

```tsx
{items.map((item) => (
  <Row key={item.id} {...item} />
))}
```

### ✅ Do — explicit return

```tsx
{items.map((item) => {
  return (
    <Row key={item.id} {...item} />
  );
})}
```

### Why

- **Consistency** — all array callbacks share the same shape regardless of single vs. multi-line bodies.
- **Future-proof** — adding statements before the return (conditionals, hooks, logging) doesn't require refactoring the callback's outer shape.
- **Intent clarity** — the explicit `return` makes it obvious the callback produces a value.

### Applies to

- All `.map()`, `.filter()`, `.flatMap()` callbacks that return JSX in `.tsx` files.
- Any other array method that returns JSX elements.

### Reference

First applied at `app/(protected)/admin/page.tsx:121`.