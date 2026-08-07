# 2-implement — Playwright verification

## Test results
- Passed: 1/5 (`page loads without error`)
- Failed: 4/5 (all upload scenarios fail — same root cause)

## Root cause of failures

**`ImageUploadField` component not present in running dev server.**

The modified `add-court-form.tsx` (which imports and uses `<ImageUploadField name="images" .../>`) exists only as **uncommitted changes** in this worktree. The running dev server(s) serve the committed version:

| Port | Source | `ImageUploadField` present | Admin courts accessible |
|-------|--------|---------------------------|------------------------|
| 3000 | Parent worktree (committed code) | **No** — plain URL text input | Yes |
| 3001 | This worktree (source matches) | Yes (source matches) | **No — /forbidden** |
| 3002 | Failed to start | — | — |

The dialog on port 3000 renders:
```html
<!-- NOT ImageUploadField — plain text input -->
<input id="images" placeholder="https://example.com/image1.jpg, ...">
```

Expected (from worktree source):
```html
<div id="image-upload-images">
  <button>Add Images</button>
  <input type="file" multiple accept="image/*" class="hidden">
</div>
```

## Fixes attempted
1. **Login button text**: Changed from `getByRole('button', { name: /sign in/i })` to `getByRole('button', { name: /login as admin/i })` — actual button text confirmed.
2. **Login URL**: `adminLogin()` uses `/auth/admin/login` (confirmed correct).
3. **Login redirect**: Changed `waitForURL` to `waitForFunction` to avoid timeout.
4. **Add Court button**: Both `getByRole('button', { name: /add court/i })` and `page.locator('button:has-text("Add Court")')` locate the button (confirmed in dialog snapshot).
5. **File input selector**: `page.locator('#image-upload-images input[type="file"]')` is correct per `image-upload-field.tsx:129-137` — but element doesn't exist because `ImageUploadField` isn't rendered.

## DB check
Cannot verify — no court with test images was created (upload never ran).

## Unverified scenarios (all blocked on missing `ImageUploadField`)
1. Add Court with single file upload → **Blocked**
2. Add Court with 3 files → **Blocked**
3. Oversize file rejection → **Blocked** (client-side validation in `ImageUploadField.handleFileChange` never runs)
4. MIME type rejection → **Blocked** (same)

## known-errors.md additions
- `ImageUploadField` not rendered in dev server — committed code does not include it; uncommitted changes not served by any accessible dev server.

## Artifacts created
- `playwright.config.ts` — already existed, no change needed.
- `tests/admin-courts-image-upload.spec.ts` — new file with 5 test scenarios.
- `tests/fixtures/` — generated inline (PNG, JPEG, oversize, PDF) via `beforeAll` at `tests/admin-courts-image-upload.spec.ts` top-level.

## How to run tests (when environment is ready)
```bash
npx playwright test tests/admin-courts-image-upload.spec.ts --reporter=list
```

**Prerequisites**: Dev server must serve the modified `add-court-form.tsx` (with `ImageUploadField`). Once that's available, expected results:
- Scenarios 1–3: Pass (admin login + court CRUD with images)
- Scenarios 4–5: Pass (validation rejects non-image/oversize)

## Phase 3 agent notes
- Login helper: `adminLogin(page)` — uses `/auth/admin/login`, button "Login as Admin", form pre-filled with `admin@example.com` / `Admin123!`
- File input: `#image-upload-images input[type="file"]` — inside `<ImageUploadField>`
- Submit button in dialog: `[role="dialog"] button[type="submit"]` (text "Add Court")
- Court name in form: `input[name="name"]`
- Description: `textarea[name="description"]`
- Price: `input[name="pricePerHour"]`
- Expected DB column: `court.images` — JSON array of URLs like `["/uploads/courts/<uuid>.png"]`
- Validation messages: "exceeds the 5 MB limit", "is not an image"
