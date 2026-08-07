# 1-explore — Playwright verification

## A. Existing Playwright setup

**No `playwright.config.*` exists anywhere in the project.** The `.gitignore` explicitly ignores `playwright.config.ts` (line 17). Playwright will therefore run with all defaults: `baseURL: http://localhost:3000`, no `webServer` configuration, headed Chromium.

**`@playwright/test: "^1.61.1"`** is listed as a devDependency in `package.json:44`. The `playwright` binary is callable via `npx playwright`.

**16 existing test files** in `tests/`:

| File | Pattern |
|------|---------|
| `tests/auth.spec.ts` | Signup, login, session |
| `tests/auth-debug.spec.ts` | Auth debug |
| `tests/auth-redirect.spec.ts` | Redirect checks |
| `tests/auth-protected-redirects.spec.ts` | Protected route redirects |
| `tests/admin-courts-crud.spec.ts` | Courts CRUD (existing — no image tests) |
| `tests/admin-courts-pagination-search.spec.ts` | Pagination/search |
| `tests/admin-availability.spec.ts` | Availability page |
| `tests/admin-dashboard-permission.spec.ts` | Dashboard permissions |
| `tests/admin-navigation.spec.ts` | Sidebar nav + console error sweep |
| `tests/admin-pages-pagination-search.spec.ts` | Pages CRUD |
| `tests/admin-pages-sort-order.spec.ts` | Pages sort |
| `tests/admin-rbac-crud.spec.ts` | RBAC CRUD |
| `tests/admin-rbac-pagination-search.spec.ts` | RBAC pagination |
| `tests/customer-bookings-tabs.spec.ts` | Customer bookings |
| `tests/customer-flow.spec.ts` | Customer flow |
| `tests/full-booking-flow.spec.ts` | Full booking |
| `tests/profile-crud.spec.ts` | Profile CRUD |
| `tests/fixtures.ts` | Custom `test` base + `uniqueEmail` fixture |
| `tests/helpers.ts` | Auth helpers, session utils, console error capture |

**Auth helper pattern (from `tests/helpers.ts:7-16`):**
```ts
export async function adminLogin(page: Page): Promise<void> {
  const email = process.env.ADMIN_EMAIL ?? 'admin@example.com';
  const password = process.env.ADMIN_PASSWORD ?? 'Admin123!';
  await page.goto('/auth/admin/login');
  await page.waitForLoadState('networkidle');
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL(/\/admin(\/|$)/, { timeout: 15_000 });
}
```

**`adminNavigation.spec.ts:9-11`** calls `adminLogin(page)` in a `beforeEach`, so tests get a fresh authenticated admin session per test. This is the established auth pattern.

---

## B. Authentication path

**DB: MariaDB container `booking_website-mariadb-1`** is **Up + healthy** on port 3310 (Docker). Prisma is connected and queryable.

**Admin user exists in DB:** `admin@example.com` is confirmed present (`SELECT email FROM user` returns it), and it belongs to group `administrators` (verified via `auth_user_group` join). The `ADMIN_EMAIL`/`ADMIN_PASSWORD` env vars were used during the seed run that created this user.

**Login URL:** `/auth/admin/login` (per `helpers.ts:11`).

**Credential resolution:** `adminLogin()` falls back to `ADMIN_EMAIL ?? 'admin@example.com'` and `ADMIN_PASSWORD ?? 'Admin123!'`. The `.env` file is gitignored and not readable by the agent, so the actual credentials used at seed time cannot be confirmed. The **default fallback `Admin123!` should be tried first** in Phase 2.

**Auth gate:** `/admin/courts` is protected by `app/(protected)/layout.tsx` → `requirePageAccess('/admin/courts')`, which checks the `page` table (seeded with `pages.courts` permission required for the admin role).

---

## C. Dev server startup

- `npm run dev` — starts Next.js dev server (`package.json:7`).
- `next.config.ts` — **no blocking configuration**. Static files under `public/uploads/` are served directly. No `remotePatterns` needed for local uploads. `next.config.ts:3-22` only defines `remotePatterns` for `images.unsplash.com`, `picsum.photos`, and `example.com`.
- **Dev server is already running** on **port 3000** (confirmed via `mcp__next-devtools__nextjs_index`). A second instance is also running on port 3001.
- No `webServer` config in playwright means tests assume the server is already running before Playwright launches.

---

## D. Implementation under test

### `lib/storage/upload.ts`

- **`validateImage(file: File): string | null`** — returns error message or null. Checks `file.type.startsWith('image/')` and `file.size > 5 * 1024 * 1024`. (`upload.ts:22-27`)
- **`saveFile(file: File): Promise<string>`** — writes to `public/uploads/courts/<uuid>.<ext>`, returns `/uploads/courts/<uuid>.<ext>`. (`upload.ts:36-50`)
- **`deleteFile(url: string): Promise<void>`** — deletes from disk, swallows ENOENT. (`upload.ts:57-70`)

### `app/(protected)/admin/courts/_components/image-upload-field.tsx`

- Props: `name: string`, `defaultUrls?: string[]`, `maxFiles?: number` (default 8), `fileInputRef?: React.RefObject<HTMLInputElement | null>`. (`image-upload-field.tsx:10-17`)
- Client-side validation mirrors server: rejects non-`image/*` MIME and files > 5 MB, shows `showErrorToast`. (`image-upload-field.tsx:62-73`)
- Renders `<input type="file" multiple accept="image/*">` inside the component (not exposed via ref upward). (`image-upload-field.tsx:129-137`)
- Renders one `<input type="hidden" name="existingImages" value={url}>` per kept URL. (`image-upload-field.tsx:123-127`)
- `triggerPick()` finds the hidden file input via `document.getElementById` and clicks it. (`image-upload-field.tsx:91-96`)

### `app/(protected)/admin/courts/_components/add-court-form.tsx`

- `fileInputRef = useRef<HTMLInputElement>(null)` passed to `ImageUploadField`. (`add-court-form.tsx:56`)
- `onSubmit` appends actual files: `for (let i = 0; i < files.length; i++) { formData.append('images', files[i]); }`. (`add-court-form.tsx:73-77`)
- `defaultValues.images = ''` (empty string, not controlled by RHF). (`add-court-form.tsx:48`)

### `app/(protected)/admin/courts/_components/edit-court-dialog.tsx`

- `fileInputRef = useRef<HTMLInputElement>(null)` passed to `ImageUploadField` with `defaultUrls={court.images}`. (`edit-court-dialog.tsx:66,260-265`)
- `onSubmit` appends new files + each `court.images` URL via `formData.append('existingImages', url)`. (`edit-court-dialog.tsx:81-91`)
- `defaultValues.images = ''` (same as add form). (`edit-court-dialog.tsx:59`)

### `actions/court-actions.ts`

- **`addCourt`**: reads `formData.getAll('images') as File[]`, validates each with `validateImage`, saves with `saveFile`, appends new URLs to parsed JSON list. Max 8 total. (`court-actions.ts:93-116`)
- **`updateCourt`**: reads `formData.getAll('existingImages') as string[]` + `formData.getAll('images') as File[]`. Merges as `[...existingImages, ...parsedUrls, ...newUrls]`. Max 8 total. (`court-actions.ts:203-240`)
- Both return `{ errors: { images: string[] } }` on validation failure.

### `lib/schemas/court-schema.ts`

- `images: z.string()` — stored as JSON-stringified `string[]`. (`court-schema.ts:20`)
- `CourtFormState` returned type: `{ errors?: Record<string, string[]>, message?: string, success?: boolean }`. (`court-schema.ts:28-32`)

### `lib/queries/court.ts`

- `getCourts` maps `court.images` (Prisma `Json`) to `string[]` via type cast at line 53. (`court.ts:53`)
- `getCourtById` does `JSON.parse(court.images)` at line 102-106 with a fallback for arrays. (`court.ts:102-106`)

### Prisma schema (`prisma/schema.prisma:53`)

- `images Json @default("[]")` — stored as JSON array in `longtext` column.

---

## E. Test fixtures strategy

### Admin authentication

Use `adminLogin(page)` from `tests/helpers.ts`. The admin user `admin@example.com` exists in the DB with admin group membership. The password is unknown but the seed fallback is `Admin123!`.

### Image fixture files

**No `playwright.config.ts` exists, so no `webServer` is auto-started.** The dev server is already running on port 3000.

For file upload tests, Playwright's `page.setInputFiles()` accepts file paths. Generate test image files in a `beforeAll` at a temp path:

**1x1 PNG (valid):** Create at `%TEMP%\test-court-img.png` using PowerShell binary manipulation or via Node.js Buffer written to disk in a `test.beforeAll` setup block.

**1x1 JPEG (valid):** Same approach for `.jpg`.

**6 MB file (oversize reject):** Write a 6 MB+ Buffer of zeros to `%TEMP%\test-oversize.png`.

**PDF file (MIME reject):** Write a minimal PDF header Buffer to `%TEMP%\test-file.pdf`.

> **Note:** `sharp` is not listed in `package.json` dependencies, so it cannot be used for inline image generation. `page.setInputFiles()` with pre-generated test files on disk is the viable path.

### Court types

The `Court` interface (`lib/types.ts:3-15`) has `images: string[]` — a real array, not JSON.

---

## F. Scenarios to test

### 1. Login + land on /admin/courts
```ts
test.beforeEach(async ({ page }) => {
  await adminLogin(page);
  await page.goto('/admin/courts');
  await page.waitForSelector('h1:has-text("Manage Courts")');
});
```

### 2. Add Court — single file upload
- Click `button:has-text("Add Court")`
- Wait for `[role="dialog"]`
- Fill name, description (≥10 chars), price
- Trigger file pick via `page.locator('#image-upload-images input[type=file]').setInputFiles(tempPngPath)`
- Expect thumbnail appears (`.w-20.h-20.rounded-lg img`)
- Submit — wait for dialog hidden
- Expect new row with the court name visible

### 3. Add Court — multi-file upload (3 images)
- Same as scenario 2 but `setInputFiles([pngPath, jpgPath, pngPath2])`
- Expect 3 thumbnails
- Submit → expect new row

### 4. Reject path — oversize (6 MB)
- Same add flow but `setInputFiles(oversizePngPath)`
- Client-side validation in `ImageUploadField.handleFileChange` fires first
- Expect `showErrorToast` ("test-oversize.png exceeds the 5 MB limit.")
- The toast is a Sonner toast (`sonner` package in deps)
- No file added — file input is cleared by `e.target.value = ''` at `image-upload-field.tsx:88`

### 5. Reject path — wrong MIME (.pdf)
- `setInputFiles(pdfPath)`
- Client-side: `showErrorToast('test-file.pdf is not an image.')` (from `image-upload-field.tsx:63`)
- No file added

### 6. Edit Court — add to existing, remove one
- Find a court row, click pencil button (`button` with `PencilIcon` — `court-actions-cell.tsx:38`)
- Wait for edit dialog
- `ImageUploadField` should show `court.images.length` existing thumbnails (from `defaultUrls={court.images}`)
- Add 1 more image, remove 1 existing
- Save Changes
- Dialog closes → row reflects new image set

### 7. Edit Court — keep all existing, no changes
- Open edit dialog, make no changes to images
- Save Changes
- `existingImages` URLs are all re-appended to FormData → server keeps them all

### 8. DB row check
After a successful add, query MariaDB:
```sql
SELECT images FROM court WHERE name = '<test-court-name>' LIMIT 1
```
Expect `images` column contains `["/uploads/courts/<uuid>.png", ...]`.

### 9. Static URL check
`curl -I http://localhost:3000/uploads/courts/<uuid>.png` → expect HTTP 200.

### 10. Dev log health
Use `mcp__next-devtools__get_logs` (or read the log file from `mcp__next-devtools__get_logs`) to check for:
- No repeated GETs on the upload endpoint
- No Prisma pool timeout errors

---

## G. Unverified / blockers

| Item | Status | Notes |
|------|--------|-------|
| `playwright.config.ts` | **Missing** | Must be created in Phase 2. Needs `baseURL: 'http://localhost:3000'`, `webServer` config, and `use: { headless: true }`. |
| Admin password | **Unknown** | `.env` is gitignored and unreadable. `Admin123!` is the fallback in `adminLogin`. Must be confirmed. |
| DB credentials in `.env` | **Unknown** | `prisma/seed.ts` reads `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` from env. Cannot read `.env`. MariaDB connection confirmed working on port 3310. |
| Test image files | **Not created yet** | Must be generated in Phase 2 `beforeAll` as temp files on disk, used with `page.setInputFiles()`. |
| `sharp` availability | **Not available** | Not in `package.json`. Cannot generate images inline. Must use pre-created temp files. |
| Orphaned-file cleanup | **Not testable via UI** | The TODO at `court-actions.ts:236` confirms removed images are NOT deleted from disk. No UI path to verify this. |
| `requireAdmin` on `addCourt`/`updateCourt` | **Gap acknowledged** | Per `2-implement.md` section "Decisions / deviations #3", action-level authz is not implemented. The page-level gate (`requirePageAccess`) is the only protection. |

---

## H. Recommendations for Phase 2

### Concrete test file path
`tests/admin-courts-image-upload.spec.ts` — new file alongside existing `admin-courts-crud.spec.ts`.

### Auth strategy
Reuse existing `adminLogin(page)` from `tests/helpers.ts:7`. Call in `test.beforeEach` for every test. Confirm `Admin123!` works against the running app; if not, the Phase 2 agent should check if `ADMIN_EMAIL`/`ADMIN_PASSWORD` are set in the shell environment or `.env` and use those.

### Fixture generation approach
In `tests/admin-courts-image-upload.spec.ts` `test.beforeAll`:
```ts
import { writeFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

const PNG_1X1 = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xDE, 0x00, 0x00, 0x00, 0x0C, 0x49, 0x44, 0x41, 0x54, 0x08, 0xD7, 0x63, 0xF8, 0xFF, 0xFF, 0x3F, 0x00, 0x05, 0xFE, 0x02, 0xFE, 0xDC, 0xCC, 0x59, 0xE7, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82]);
const JPEG_1X1 = Buffer.from([0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0xFF, 0xDB, 0x00, 0x43, 0x00, 0x08, 0x06, 0x06, 0x07, 0x06, 0x05, 0x08, 0x07, 0x07, 0x07, 0x09, 0x09, 0x08, 0x0A, 0x0C, 0x14, 0x0D, 0x0C, 0x0B, 0x0B, 0x0C, 0x19, 0x12, 0x13, 0x0F, 0x14, 0x1D, 0x1A, 0x1F, 0x1E, 0x1D, 0x1A, 0x1C, 0x1C, 0x20, 0x24, 0x2E, 0x27, 0x20, 0x22, 0x2C, 0x23, 0x1C, 0x1C, 0x28, 0x37, 0x29, 0x2C, 0x30, 0x31, 0x34, 0x34, 0x34, 0x1F, 0x27, 0x39, 0x3D, 0x38, 0x32, 0x3C, 0x2E, 0x33, 0x34, 0x32, 0xFF, 0xC0, 0x00, 0x0B, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xFF, 0xC4, 0x00, 0x1F, 0x00, 0x00, 0x01, 0x05, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0A, 0x0B, 0xFF, 0xC4, 0x00, 0xB5, 0x10, 0x00, 0x02, 0x01, 0x03, 0x03, 0x02, 0x04, 0x03, 0x05, 0x05, 0x04, 0x04, 0x00, 0x00, 0x01, 0x7D, 0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13, 0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xA1, 0x08, 0x23, 0x42, 0xB1, 0xC1, 0x15, 0x52, 0xD1, 0xF0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0A, 0x16, 0x17, 0x18, 0x19, 0x1A, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2A, 0x34, 0x35, 0x36, 0x37, 0x38, 0x39, 0x3A, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4A, 0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5A, 0x63, 0x64, 0x65, 0x66, 0x67, 0x68, 0x69, 0x6A, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7A, 0x83, 0x84, 0x85, 0x86, 0x87, 0x88, 0x89, 0x8A, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98, 0x99, 0x9A, 0xA2, 0xA3, 0xA4, 0xA5, 0xA6, 0xA7, 0xA8, 0xA9, 0xAA, 0xB2, 0xB3, 0xB4, 0xB5, 0xB6, 0xB7, 0xB8, 0xB9, 0xBA, 0xC2, 0xC3, 0xC4, 0xC5, 0xC6, 0xC7, 0xC8, 0xC9, 0xCA, 0xD2, 0xD3, 0xD4, 0xD5, 0xD6, 0xD7, 0xD8, 0xD9, 0xDA, 0xE1, 0xE2, 0xE3, 0xE4, 0xE5, 0xE6, 0xE7, 0xE8, 0xE9, 0xEA, 0xF1, 0xF2, 0xF3, 0xF4, 0xF5, 0xF6, 0xF7, 0xF8, 0xF9, 0xFA, 0xFF, 0xDA, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3F, 0x00, 0xFB, 0xD5, 0xDB, 0x20, 0xA8, 0xF8, 0xAF, 0xFF, 0xD9]);
const OVERSIZED = Buffer.alloc(6 * 1024 * 1024 + 1, 0xFF);
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/MediaBox[0 0 612 792]/Parent 2 0 R>>endobj\nxref\n0 4\n0000000000 65535 f\n0000000009 00000 n\n0000000058 00000 n\n0000000115 00000 n\ntrailer<</Size 4/Root 1 0 R>>\nstartxref\n193\n%%EOF');

let tmpDir: string;
test.beforeAll(async () => {
  tmpDir = tmpdir();
  writeFileSync(join(tmpDir, 'valid.png'), PNG_1X1);
  writeFileSync(join(tmpDir, 'valid.jpg'), JPEG_1X1);
  writeFileSync(join(tmpDir, 'oversize.png'), OVERSIZED);
  writeFileSync(join(tmpDir, 'reject.pdf'), PDF);
});
```

### Sample test code skeleton (first scenario)

```ts
// tests/admin-courts-image-upload.spec.ts
import { test, expect } from '@playwright/test';
import { adminLogin } from './helpers';
import { writeFileSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';

// Generate minimal valid test images inline
const PNG_1X1 = Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A,0x00,0x00,0x00,0x0D,0x49,0x48,0x44,0x52,0x00,0x00,0x00,0x01,0x00,0x00,0x00,0x01,0x08,0x02,0x00,0x00,0x00,0x90,0x77,0x53,0xDE,0x00,0x00,0x00,0x0C,0x49,0x44,0x41,0x54,0x08,0xD7,0x63,0xF8,0xFF,0xFF,0x3F,0x00,0x05,0xFE,0x02,0xFE,0xDC,0xCC,0x59,0xE7,0x00,0x00,0x00,0x00,0x49,0x45,0x4E,0x44,0xAE,0x42,0x60,0x82]);

test.describe('Admin Courts Image Upload', () => {
  let tmpDir: string;
  test.beforeAll(async () => {
    tmpDir = tmpdir();
    writeFileSync(join(tmpDir, 'valid.png'), PNG_1X1);
  });

  test.beforeEach(async ({ page }) => {
    await adminLogin(page);
    await page.goto('/admin/courts');
    await page.waitForSelector('h1:has-text("Manage Courts")');
  });

  test('Add Court — single image upload', async ({ page }) => {
    const courtName = `Img Test Court ${Date.now()}`;
    await page.click('button:has-text("Add Court")');
    await page.waitForSelector('[role="dialog"]');
    await page.fill('input[name="name"]', courtName);
    await page.fill('textarea[name="description"]', 'A court for image upload testing purposes');
    await page.fill('input[name="pricePerHour"]', '100');
    // Upload file via hidden file input
    await page.locator('#image-upload-images input[type="file"]').setInputFiles(join(tmpDir, 'valid.png'));
    // Expect thumbnail appears
    await expect(page.locator('#image-upload-images .w-20.h-20 img')).toBeVisible();
    await page.click('button[type="submit"]:has-text("Add Court")');
    await page.waitForSelector('[role="dialog"]', { state: 'hidden' });
    await expect(page.locator(`table tbody >> text="${courtName}"`)).toBeVisible();
  });
});
```

---

docs/tracker/handoff/20-courts-img-up-playwright/1-explore.md — Confirmed: no playwright.config.ts exists (uses defaults), dev server running on port 3000, MariaDB container healthy, admin user `admin@example.com` exists in DB, auth via `adminLogin()` helper, file upload via `page.locator('#image-upload-images input[type="file"]').setInputFiles(...)`. Phase 2 needs to create `playwright.config.ts`, confirm admin password, and generate temp fixture files.
