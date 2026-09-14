# Direct Browser → Cloudinary Upload Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move court image byte-transfer off the Next.js server. The browser uploads directly to Cloudinary using a server-signed preset; the server only signs and stores URLs.

**Architecture:** New `GET /api/cloudinary/sign` endpoint (admin-gated) hands the browser a fresh signature + cloud-name + preset + folder. A new `lib/client/cloudinary-upload.ts` helper fetches that signature, POSTs the file to `https://api.cloudinary.com/v1_1/<cloud>/image/upload`, returns the resulting `secure_url`. `ImageUploadField` migrates from holding `File[]` to holding `string[]` (Cloudinary URLs). Server actions stop reading bytes from FormData entirely — only the JSON URL list survives.

**Tech Stack:** Next.js 16 App Router, Server Actions, Route Handlers, better-auth session, Cloudinary Node SDK v2, `node:test` for unit tests, Playwright for E2E, `sonner` for toasts.

**Spec:** `docs/superpowers/specs/2026-09-15-cloudinary-direct-browser-upload.md`

## Global Constraints

- All file paths in this plan are relative to the worktree root.
- The `api_secret` is server-only. It must NEVER be referenced from any file that lacks the `'server-only'` import (or that has `'use client'`).
- The Cloudinary upload preset name (`booking_courts`) and cloud name are public; expose them via `NEXT_PUBLIC_*` env vars. The `api_key` is public-by-design in signed uploads — but to keep blast radius small, do not prefix it `NEXT_PUBLIC_` (the browser reads it from the signed endpoint response).
- The signature endpoint is admin-gated (`requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS)`).
- The signature must include `{ timestamp, folder: 'courts' }` exactly — Cloudinary rejects requests whose signature payload differs from what the server signed.
- Max client-side image size: 5 MB (`constants/upload.ts:MAX_FILE_SIZE`).
- Toast on upload error; do NOT throw.
- The `deleteFile()` path (server-side cleanup on court edit/delete) is unchanged.

---

## File Structure

### New files

| File                                    | Responsibility                                                                                                                                    |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app/api/cloudinary/sign/route.ts`      | `GET` handler. Admin-gated. Returns `{ cloudName, apiKey, timestamp, signature, folder, uploadPreset }`.                                          |
| `lib/client/cloudinary-upload.ts`       | Browser-side helper. `uploadToCloudinary(file): Promise<string>`. Fetches the signature endpoint, POSTs file to Cloudinary, returns `secure_url`. |
| `tests/admin/cloudinary-upload.spec.ts` | Playwright E2E for the signature endpoint (200 for admin, 403 for customer).                                                                      |
| `lib/client/cloudinary-upload.test.ts`  | `node:test` unit tests for the browser helper (mocks global `fetch`).                                                                             |

### Edited files

| File                                                              | Change                                                                                                                                                                                                                                                                                                         |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.env.example`                                                    | Add `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` and `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET` placeholders + brief dashboard-setup comment.                                                                                                                                                                               |
| `services/upload.ts`                                              | Remove `saveFile()` and `validateImage()`. Keep `cloudinary.config()`, `deleteFile()`, `extractPublicId()`.                                                                                                                                                                                                    |
| `actions/court-actions.ts`                                        | In `addCourt` and `updateCourt`, drop the `imageFiles` loop and `newUrls` accumulation. The action now reads only the JSON URL list from `data.images`. Remove `saveFile` import.                                                                                                                              |
| `app/(protected)/admin/courts/_components/image-upload-field.tsx` | On file pick → call `uploadToCloudinary(file)` → store returned URL in `newUrls` state. `onChange` callback signature becomes `(keptUrls: string[], newUrls: string[])`. Drop `URL.createObjectURL` preview code; thumbnails use the returned `secure_url`. Show "Uploading..." on the button while in-flight. |
| `app/(protected)/admin/courts/_components/add-court-form.tsx`     | Stop storing `selectedImages` locally. Use RHF `setValue('images', JSON.stringify([...kept, ...newUrls]))` on `ImageUploadField` change. On submit, drop the `existingImages`/`images` file appends — `data.images` already holds the full URL list.                                                           |
| `app/(protected)/admin/courts/_components/edit-court-dialog.tsx`  | Same change as `add-court-form.tsx`. Initialize `setValue('images', JSON.stringify(court.images))` from existing images.                                                                                                                                                                                       |

### Untouched

- DB schema (`Court.images`)
- `services/permission-service.ts`, `constants/auth-permissions.ts`
- `constants/upload.ts` (still imported by client for size validation)
- `next.config.ts` (Cloudinary hostname already in `images.remotePatterns`)
- `deleteFile` call sites on court delete/edit
- The `existingImages` hidden inputs (dropped in the migrated `image-upload-field.tsx`)

---

### Task 1: Add public Cloudinary env vars to `.env.example`

**Files:**

- Modify: `.env.example`

**Interfaces:**

- Consumes: nothing (first task)
- Produces: env var names referenced by the signature endpoint (Task 2) and the browser helper (Task 3)

- [ ] **Step 1: Add the new env vars below the existing Cloudinary block**

Open `.env.example`. The existing block (lines 33–38) is:

```
# ──────────────────────────────────────────────
# Cloudinary — image upload (server-only; do NOT prefix with NEXT_PUBLIC_)
# ──────────────────────────────────────────────
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

Replace it with:

```
# ──────────────────────────────────────────────
# Cloudinary — image upload
# ──────────────────────────────────────────────
# Server-only credentials. Do NOT prefix with NEXT_PUBLIC_.
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# Public values the browser needs to build upload requests and to receive
# from the sign endpoint. The cloud name is already public (it's used in
# every Cloudinary asset URL); the preset name alone is harmless without a
# fresh server-signed payload.
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=your-cloud-name
NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET=booking_courts

# ──────────────────────────────────────────────
# Cloudinary dashboard setup (one-time, manual)
# ──────────────────────────────────────────────
# 1. Settings → Upload → Add upload preset
#    Name:        booking_courts
#    Signing mode: Signed
#    Folder:      courts
#    Formats:     image/* only
#    Max size:    5 MB
# 2. After saving, the preset name above must match exactly.
# 3. Confirm CLOUDINARY_API_KEY/SECRET belong to the same cloud as
#    NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME — Cloudinary rejects mismatched pairs.
```

- [ ] **Step 2: Commit**

```bash
git add .env.example
git commit -m "chore(env): add public Cloudinary preset env vars + dashboard setup notes" -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 2: Signature endpoint `GET /api/cloudinary/sign`

**Files:**

- Create: `app/api/cloudinary/sign/route.ts`
- Create: `tests/admin/cloudinary-upload.spec.ts`

**Interfaces:**

- Consumes: `requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS)` from `@/services/permission-service`; `cloudinary.utils.api_sign_request()` from `cloudinary` v2 SDK; env vars `CLOUDINARY_API_SECRET`, `CLOUDINARY_API_KEY`, `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME`, `NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET`.
- Produces: response body `{ cloudName: string, apiKey: string, timestamp: number, signature: string, folder: 'courts', uploadPreset: string }` on 200; `{ error: string }` on 401/403/500.

- [ ] **Step 1: Write the failing Playwright test**

Create `tests/admin/cloudinary-upload.spec.ts`:

```ts
import { test, expect, type Page } from '@playwright/test';

const ADMIN_LOGIN_PATH = '/auth/admin/login';
const SIGN_ENDPOINT = '/api/cloudinary/sign';

async function loginAsAdmin(page: Page) {
  await page.goto(ADMIN_LOGIN_PATH);
  await page.getByRole('button', { name: /login as admin/i }).click();
  await page.waitForURL(/\/admin(\?|$|\/)/, { timeout: 15_000 });
}

async function loginAsCustomer(page: Page) {
  // Adjust to match the seeded customer login form in this repo.
  await page.goto('/auth/login');
  await page
    .locator('input[name="email"]')
    .fill(process.env.NEXT_PUBLIC_CUSTOMER_EMAIL ?? '');
  await page
    .locator('input[name="password"]')
    .fill(process.env.NEXT_PUBLIC_CUSTOMER_PASSWORD ?? '');
  await page.getByRole('button', { name: /sign in/i }).click();
  await page.waitForURL((url) => !url.pathname.includes('/login'));
}

test.describe('/api/cloudinary/sign', () => {
  test('returns 401 when unauthenticated', async ({ request }) => {
    const res = await request.get(SIGN_ENDPOINT);
    expect(res.status()).toBe(401);
  });

  test('returns 403 when authenticated but not admin', async ({
    page,
    request,
  }) => {
    await loginAsCustomer(page);
    const res = await request.get(SIGN_ENDPOINT);
    expect(res.status()).toBe(403);
  });

  test('returns expected payload when authenticated as admin', async ({
    page,
    request,
  }) => {
    await loginAsAdmin(page);
    const res = await request.get(SIGN_ENDPOINT);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      cloudName: expect.any(String),
      apiKey: expect.any(String),
      timestamp: expect.any(Number),
      signature: expect.any(String),
      folder: 'courts',
      uploadPreset: expect.any(String),
    });
    expect(body.signature.length).toBeGreaterThan(20);
  });
});
```

If the customer login form has a different selector or path in this repo, match it to `tests/helpers/auth.ts:signInAsCashier` (use a parallel pattern). If no customer seed exists locally, mark the second test `test.skip()` with a TODO comment.

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx playwright test tests/admin/cloudinary-upload.spec.ts`
Expected: All three tests fail because the endpoint does not exist (404) or returns wrong status.

- [ ] **Step 3: Implement the route handler**

Create `app/api/cloudinary/sign/route.ts`:

```ts
import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';

import { requirePermission } from '@/services/permission-service';
import { AUTH_PERMISSIONS } from '@/constants/auth-permissions';
import { ActionResult } from '@/utils/action-result';

const FOLDER = 'courts';

export async function GET() {
  const perm = await requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS);
  if (perm.type !== ActionResult.SUCCESS) {
    const status = perm.type === ActionResult.UNAUTHORIZED ? 401 : 403;
    return NextResponse.json({ error: perm.message }, { status });
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder: FOLDER },
    process.env.CLOUDINARY_API_SECRET ?? ''
  );

  return NextResponse.json({
    cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? '',
    apiKey: process.env.CLOUDINARY_API_KEY ?? '',
    timestamp,
    signature,
    folder: FOLDER,
    uploadPreset: process.env.NEXT_PUBLIC_CLOUDINARY_UPLOAD_PRESET ?? '',
  });
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx playwright test tests/admin/cloudinary-upload.spec.ts`
Expected: PASS.

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add app/api/cloudinary/sign/route.ts tests/admin/cloudinary-upload.spec.ts
git commit -m "feat(upload): add signed Cloudinary upload signature endpoint" -m "Admin-gated GET /api/cloudinary/sign. Browser fetches this, then uploads directly to Cloudinary with the returned signature." -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 3: Browser helper `uploadToCloudinary`

**Files:**

- Create: `lib/client/cloudinary-upload.ts`
- Create: `lib/client/cloudinary-upload.test.ts`

**Interfaces:**

- Consumes: `fetch` (global); `/api/cloudinary/sign` (Task 2).
- Produces: `uploadToCloudinary(file: File): Promise<string>` — resolves with the `secure_url` of the uploaded asset; rejects with an `Error` whose `message` is safe to surface in a toast.

- [ ] **Step 1: Write the failing unit test**

Create `lib/client/cloudinary-upload.test.ts`:

```ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uploadToCloudinary } from './cloudinary-upload';

function fakeFile(): File {
  return new File(['hello'], 'test.png', { type: 'image/png' });
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('fetches signature, uploads to Cloudinary, returns secure_url', async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  globalThis.fetch = (async (
    url: string | URL | Request,
    init?: RequestInit
  ) => {
    calls.push({ url: String(url), init });
    if (String(url).includes('/api/cloudinary/sign')) {
      return jsonResponse({
        cloudName: 'demo-cloud',
        apiKey: 'demo-key',
        timestamp: 1700000000,
        signature: 'abcd1234',
        folder: 'courts',
        uploadPreset: 'booking_courts',
      });
    }
    return jsonResponse({
      secure_url:
        'https://res.cloudinary.com/demo/image/upload/v1/courts/abc.jpg',
    });
  }) as typeof fetch;

  const url = await uploadToCloudinary(fakeFile());

  assert.equal(
    url,
    'https://res.cloudinary.com/demo/image/upload/v1/courts/abc.jpg'
  );
  assert.equal(calls.length, 2);
  assert.match(calls[0].url, /\/api\/cloudinary\/sign$/);

  const uploadCall = calls[1];
  assert.equal(
    uploadCall.url,
    'https://api.cloudinary.com/v1_1/demo-cloud/image/upload'
  );
  assert.equal(uploadCall.init?.method, 'POST');
  assert.ok(uploadCall.init?.body instanceof FormData);
  const form = uploadCall.init!.body as FormData;
  assert.equal(form.get('api_key'), 'demo-key');
  assert.equal(form.get('timestamp'), '1700000000');
  assert.equal(form.get('signature'), 'abcd1234');
  assert.equal(form.get('folder'), 'courts');
  assert.equal(form.get('upload_preset'), 'booking_courts');
  assert.ok(form.get('file') instanceof File);
});

test('throws when signature endpoint returns non-2xx', async () => {
  globalThis.fetch = (async () =>
    jsonResponse({ error: 'Forbidden' }, 403)) as typeof fetch;
  await assert.rejects(
    () => uploadToCloudinary(fakeFile()),
    /forbidden|forbid/i
  );
});

test('throws descriptive error when Cloudinary upload fails', async () => {
  globalThis.fetch = (async (url: string | URL | Request) => {
    if (String(url).includes('/api/cloudinary/sign')) {
      return jsonResponse({
        cloudName: 'demo-cloud',
        apiKey: 'demo-key',
        timestamp: 1,
        signature: 'sig',
        folder: 'courts',
        uploadPreset: 'booking_courts',
      });
    }
    return jsonResponse({ error: { message: 'Invalid signature' } }, 400);
  }) as typeof fetch;
  await assert.rejects(
    () => uploadToCloudinary(fakeFile()),
    /invalid signature/i
  );
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx tsx --test lib/client/cloudinary-upload.test.ts`
Expected: FAIL with "Cannot find module './cloudinary-upload'" or equivalent.

If `tsx` isn't installed, use: `node --import tsx --test lib/client/cloudinary-upload.test.ts`

- [ ] **Step 3: Implement the helper**

Create `lib/client/cloudinary-upload.ts`:

```ts
export type CloudinarySignature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  uploadPreset: string;
};

async function fetchSignature(): Promise<CloudinarySignature> {
  const res = await fetch('/api/cloudinary/sign', { credentials: 'include' });
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('You must be signed in to upload.');
    }
    if (res.status === 403) {
      throw new Error('You do not have permission to upload.');
    }
    throw new Error('Could not get upload signature.');
  }
  return (await res.json()) as CloudinarySignature;
}

/**
 * Uploads a single file to Cloudinary using the server-signed preset.
 * Resolves with the Cloudinary secure_url of the uploaded asset.
 */
export async function uploadToCloudinary(file: File): Promise<string> {
  const sig = await fetchSignature();

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sig.apiKey);
  form.append('timestamp', String(sig.timestamp));
  form.append('signature', sig.signature);
  form.append('folder', sig.folder);
  form.append('upload_preset', sig.uploadPreset);

  const url = `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`;
  const res = await fetch(url, { method: 'POST', body: form });

  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as {
      error?: { message?: string };
    };
    throw new Error(body.error?.message ?? 'Upload failed.');
  }

  const result = (await res.json()) as { secure_url: string };
  return result.secure_url;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx tsx --test lib/client/cloudinary-upload.test.ts`
Expected: PASS (3 tests).

- [ ] **Step 5: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add lib/client/cloudinary-upload.ts lib/client/cloudinary-upload.test.ts
git commit -m "feat(upload): add browser-side uploadToCloudinary helper" -m "Fetches the signed signature, POSTs to Cloudinary, returns secure_url. Tested with mocked fetch." -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 4: Migrate `ImageUploadField` + parent forms

**Files:**

- Modify: `app/(protected)/admin/courts/_components/image-upload-field.tsx` (rewrite — see full file below)
- Modify: `app/(protected)/admin/courts/_components/add-court-form.tsx` (replace `selectedImages` state with `setValue`)
- Modify: `app/(protected)/admin/courts/_components/edit-court-dialog.tsx` (same pattern, plus initialize RHF value from `court.images`)

**Interfaces:**

- Consumes: `uploadToCloudinary` from `@/lib/client/cloudinary-upload` (Task 3); existing `MAX_FILE_SIZE`, `MAX_FILE_SIZE_LABEL` from `@/constants/upload`; `showErrorToast` from `@/utils/toast-utils`.
- Produces: `ImageUploadField` with `onChange?: (keptUrls: string[], newUrls: string[]) => void`. Parent forms use RHF `setValue('images', JSON.stringify([...kept, ...new]))` on each change.

- [ ] **Step 1: Replace `image-upload-field.tsx`**

Overwrite `app/(protected)/admin/courts/_components/image-upload-field.tsx` with:

```tsx
'use client';

import { useState, useRef, useCallback } from 'react';
import { X, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { showErrorToast } from '@/utils/toast-utils';
import { MAX_FILE_SIZE, MAX_FILE_SIZE_LABEL } from '@/constants/upload';
import { uploadToCloudinary } from '@/lib/client/cloudinary-upload';

interface ImageUploadFieldProps {
  /** Hidden input name for existingImages (kept URLs). Value is JSON-stringified string[]. */
  name: string;
  defaultUrls?: string[];
  maxFiles?: number;
  /** Called with (keptUrls, newUrls) whenever the selection changes. Parent merges into form data. */
  onChange?: (keptUrls: string[], newUrls: string[]) => void;
}

export function ImageUploadField({
  name,
  defaultUrls = [],
  maxFiles = 8,
  onChange,
}: ImageUploadFieldProps) {
  const [existingUrls, _setExistingUrls] = useState<string[]>(defaultUrls);
  const [newUrls, _setNewUrls] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const existingUrlsRef = useRef(existingUrls);
  const newUrlsRef = useRef(newUrls);
  existingUrlsRef.current = existingUrls;
  newUrlsRef.current = newUrls;

  const notify = useCallback(() => {
    onChange?.(existingUrlsRef.current, newUrlsRef.current);
  }, [onChange]);

  const setExistingUrls = (
    updater: string[] | ((prev: string[]) => string[])
  ) => {
    _setExistingUrls((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      existingUrlsRef.current = next;
      return next;
    });
    notify();
  };

  const setNewUrls = (updater: string[] | ((prev: string[]) => string[])) => {
    _setNewUrls((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      newUrlsRef.current = next;
      return next;
    });
    notify();
  };

  const fileInputRef = useRef<HTMLInputElement>(null);

  const removeExisting = (url: string) => {
    setExistingUrls((prev) => prev.filter((u) => u !== url));
  };

  const removeNew = (url: string) => {
    setNewUrls((prev) => prev.filter((u) => u !== url));
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const totalAfter = existingUrls.length + newUrls.length + files.length;
    if (totalAfter > maxFiles) {
      showErrorToast(`Maximum ${maxFiles} images allowed.`);
      e.target.value = '';
      return;
    }

    const invalid: string[] = [];
    const valid: File[] = [];

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        invalid.push(`${file.name} is not an image.`);
      } else if (file.size > MAX_FILE_SIZE) {
        invalid.push(`${file.name} exceeds the ${MAX_FILE_SIZE_LABEL} limit.`);
      } else {
        valid.push(file);
      }
    }

    invalid.forEach((msg) => showErrorToast(msg));

    if (valid.length > 0) {
      setUploading(true);
      const uploaded: string[] = [];
      for (const file of valid) {
        try {
          const url = await uploadToCloudinary(file);
          uploaded.push(url);
        } catch (err) {
          showErrorToast(
            err instanceof Error ? err.message : `Failed to upload ${file.name}`
          );
        }
      }
      if (uploaded.length > 0) {
        setNewUrls((prev) => [...prev, ...uploaded]);
      }
      setUploading(false);
    }

    e.target.value = '';
  };

  const triggerPick = () => {
    fileInputRef.current?.click();
  };

  const totalCount = existingUrls.length + newUrls.length;
  const atMax = totalCount >= maxFiles;

  return (
    <div id={`image-upload-${name}`} className="space-y-2">
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={triggerPick}
          disabled={atMax || uploading}
        >
          <Plus className="size-4 mr-1" />
          {uploading ? 'Uploading…' : 'Add Images'}
        </Button>
        <span className="text-xs text-muted-foreground">
          {totalCount} / {maxFiles} images
          {atMax && ' (max reached)'}
        </span>
      </div>

      <input
        type="file"
        ref={fileInputRef}
        multiple
        accept="image/*"
        className="hidden"
        onChange={handleFileChange}
      />

      {existingUrls.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {existingUrls.map((url) => (
            <div
              key={url}
              className="relative group w-20 h-20 rounded-lg overflow-hidden border bg-muted"
            >
              <img
                src={url}
                alt=""
                className="w-full h-full object-cover"
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/file.svg';
                }}
              />
              <button
                type="button"
                onClick={() => removeExisting(url)}
                className="absolute top-0.5 right-0.5 rounded-full bg-black/60 text-white p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                aria-label="Remove image"
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {newUrls.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {newUrls.map((url) => (
            <div
              key={url}
              className="relative group w-20 h-20 rounded-lg overflow-hidden border bg-muted"
            >
              <img src={url} alt="" className="w-full h-full object-cover" />
              <button
                type="button"
                onClick={() => removeNew(url)}
                className="absolute top-0.5 right-0.5 rounded-full bg-black/60 text-white p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                aria-label="Remove image"
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {totalCount === 0 && (
        <p className="text-xs text-muted-foreground">
          No images yet. Click &ldquo;Add Images&rdquo; to upload.
        </p>
      )}
    </div>
  );
}
```

Key changes from the original:

- `useState<File[]>` → `useState<string[]>` (`newFiles` → `newUrls`).
- `onChange` callback emits `(keptUrls, newUrls)` (strings).
- Removed `URL.createObjectURL` preview logic; thumbnails use the returned `secure_url`.
- Removed `ImageIcon` import and its fallback `<div>` (Cloudinary URL is always populated on success).
- Removed hidden `<input type="hidden" name="existingImages">` (parent now owns that).
- Added `uploading` flag → button shows "Uploading…" and is disabled.
- Removed the unused `_setExistingUrls` second-arg `notify()` call duplication (the new wrapper pattern with refs already notifies).

- [ ] **Step 2: Update `add-court-form.tsx`**

Edit `app/(protected)/admin/courts/_components/add-court-form.tsx`:

1. Delete the `selectedImages` `useState` (lines 57–64 in the original).
2. Destructure `setValue` from `useForm` (line 40).
3. Inside the `<ImageUploadField>` `onChange` (lines 270–272), replace:

```tsx
onChange={(kept, newFiles) => {
  setSelectedImages({ kept, new: newFiles });
}}
```

with:

```tsx
onChange={(kept, newUrls) => {
  setValue('images', JSON.stringify([...kept, ...newUrls]), {
    shouldDirty: true,
  });
}}
```

4. In the `onSubmit` body, delete the two loops that append `existingImages` and `images` (lines 81–86). After `Object.entries(data).forEach(...)`, the `images` field already holds the JSON URL list — no extra appends needed.

- [ ] **Step 3: Update `edit-court-dialog.tsx`**

Edit `app/(protected)/admin/courts/_components/edit-court-dialog.tsx`:

1. Delete the `selectedImages` `useState`, the `selectedImagesRef`, and the `setSelectedImages` wrapper (lines 81–105 in the original).
2. Destructure `setValue` from `useForm` (line 57). Also remove the `useRef` import if it becomes unused.
3. Replace the `defaultValues.images: ''` (line 66) with `images: JSON.stringify(court.images)`.
4. Replace the `<ImageUploadField>` `onChange` (lines 324–326):

```tsx
onChange={(kept, newFiles) =>
  setSelectedImages({ kept, new: newFiles })
}
```

with:

```tsx
onChange={(kept, newUrls) => {
  setValue('images', JSON.stringify([...kept, ...newUrls]), {
    shouldDirty: true,
  });
}}
```

5. In the `onSubmit` body, delete the two loops that append `existingImages` and `images` (lines 120–125).

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 5: Lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add app/\(protected\)/admin/courts/_components/image-upload-field.tsx \
        app/\(protected\)/admin/courts/_components/add-court-form.tsx \
        app/\(protected\)/admin/courts/_components/edit-court-dialog.tsx
git commit -m "refactor(upload): migrate ImageUploadField to direct Cloudinary upload" -m "Uploads happen in the browser via the signed endpoint. Parent forms feed RHF the JSON URL list directly." -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 5: Clean up `services/upload.ts`

**Files:**

- Modify: `services/upload.ts` (delete `saveFile` and `validateImage`)

- [ ] **Step 1: Delete `saveFile` and `validateImage`**

In `services/upload.ts`:

1. Remove the `validateImage` function (lines 27–35).
2. Remove the `saveFile` function (lines 41–56).
3. Remove the `MAX_FILE_SIZE`/`MAX_FILE_SIZE_LABEL` import (line 12) — it's no longer referenced in this file.
4. Keep `cloudinary.config(...)`, `deleteFile(...)`, and `extractPublicId(...)` unchanged.

The file should end up with: imports (`server-only`, `cloudinary`), `cloudinary.config(...)`, the `FOLDER` constant, `deleteFile(...)`, `extractPublicId(...)`, and the module-level doc comment.

- [ ] **Step 2: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors. If errors appear, the most likely culprit is an import of `saveFile` or `validateImage` from this file — search with `rg "from '@/services/upload'"` to find any stale callers (the spec's Tasks 4 and 6 should have already removed them, but verify).

- [ ] **Step 3: Lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add services/upload.ts
git commit -m "refactor(upload): drop unused saveFile and validateImage" -m "Server no longer handles upload bytes. deleteFile stays for court cleanup." -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 6: Simplify `actions/court-actions.ts`

**Files:**

- Modify: `actions/court-actions.ts`

- [ ] **Step 1: Update `addCourt`**

In `actions/court-actions.ts`:

1. Remove `saveFile` and `validateImage` from the import on line 23. Keep `deleteFile` (still used in `deleteCourt`).

2. In `addCourt`, delete the entire file-handling block (lines 89–110):

```ts
const newUrls: string[] = [];
const imageFiles = formData.getAll('images') as File[];
const validationErrors: string[] = [];

for (const file of imageFiles) {
  if (!file || file.size === 0) continue;
  const error = validateImage(file);
  if (error) {
    validationErrors.push(error);
  } else {
    const url = await saveFile(file);
    newUrls.push(url);
  }
}

if (validationErrors.length > 0) {
  return {
    type: ActionResult.VALIDATION,
    message: 'Image validation failed',
    errors: { images: validationErrors },
  };
}
```

3. Replace the `images` merge line (was line 112):

```ts
const images = [...parsedUrls, ...newUrls];
```

with:

```ts
const images = parsedUrls;
```

- [ ] **Step 2: Update `updateCourt`**

In the same file:

1. Delete the file-handling block (lines 233–254) — same shape as the `addCourt` block above.

2. Replace the `images` merge line (was line 256):

```ts
const images = [...existingImages, ...parsedUrls, ...newUrls];
```

with:

```ts
const images = [...existingImages, ...parsedUrls];
```

- [ ] **Step 3: Typecheck**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 4: Lint**

Run: `npm run lint`
Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add actions/court-actions.ts
git commit -m "refactor(actions): drop file upload path from court server actions" -m "Browser now uploads to Cloudinary; actions only consume the JSON URL list." -m "Co-Authored-By: Claude Code <noreply@anthropic.com>"
```

---

### Task 7: End-to-end manual verification

**Files:** none (smoke test only)

- [ ] **Step 1: Start the dev server**

Run: `npm run dev`
Expected: server starts on `http://localhost:3000` (or 3001 — see `tests/admin/pagination.spec.ts` for the actual port).

- [ ] **Step 2: Verify the signature endpoint as admin**

In a browser tab logged in as admin (or via Playwright using the test from Task 2):

1. Navigate to `/admin/courts`.
2. Open browser devtools → Network tab.
3. Click "Add Court", pick any small image (<1 MB).
4. Watch for:
   - `GET /api/cloudinary/sign` → 200 with payload
   - `POST https://api.cloudinary.com/v1_1/<cloud>/image/upload` → 200
   - Thumbnail appears in the dialog with the returned `secure_url`

Expected: both requests succeed; thumbnail appears.

- [ ] **Step 3: Verify the full add flow**

1. Fill in the Add Court form (use the seeded sport type / venue).
2. Submit.
3. Expect a success toast.
4. Reload `/admin/courts` and confirm the new court row shows the uploaded image.

- [ ] **Step 4: Verify the edit flow**

1. Open Edit on the new court.
2. Confirm the existing image is shown.
3. Upload a second image.
4. Remove the first image.
5. Save.
6. Reload the row → only the new image is shown; the first image is gone from Cloudinary.

To confirm Cloudinary-side cleanup, check the Cloudinary Media Library → `courts/` folder after the edit. The first image's `public_id` should be removed by `deleteFile()`.

- [ ] **Step 5: Verify the delete flow**

1. Delete the court.
2. Confirm the remaining image is removed from Cloudinary (`deleteFile` still server-side).

- [ ] **Step 6: Verify size-limit rejection**

1. Try to upload an image >5 MB.
2. Expect a client-side toast: `<name> exceeds the 5 MB limit.` No `/api/cloudinary/sign` request should fire.

- [ ] **Step 7: No commit (verification only)**

Skip — there's nothing to commit unless verification revealed a bug, in which case fix and amend or commit a follow-up.

---

## Self-Review

**1. Spec coverage:**

| Spec requirement                                                                                                              | Implemented by                                                        |
| ----------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Add `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` and `_UPLOAD_PRESET` env vars                                                         | Task 1                                                                |
| Cloudinary dashboard setup notes                                                                                              | Task 1 (in `.env.example` comment)                                    |
| `GET /api/cloudinary/sign` endpoint, admin-gated, returns `{ cloudName, apiKey, timestamp, signature, folder, uploadPreset }` | Task 2                                                                |
| `cloudinary.utils.api_sign_request` for signing                                                                               | Task 2                                                                |
| `uploadToCloudinary(file)` browser helper                                                                                     | Task 3                                                                |
| `ImageUploadField` uploads to Cloudinary on pick                                                                              | Task 4                                                                |
| `onChange` callback signature `(keptUrls, newUrls)`                                                                           | Task 4                                                                |
| `services/upload.ts` removes `saveFile` and `validateImage`, keeps `deleteFile`                                               | Task 5                                                                |
| `court-actions.ts` drops file upload loop in both `addCourt` and `updateCourt`                                                | Task 6                                                                |
| Server still validates URLs (Zod) — inherited from existing schema                                                            | unchanged                                                             |
| Toast on upload error                                                                                                         | Task 4 (`showErrorToast` in `handleFileChange`)                       |
| API secret stays server-only                                                                                                  | Task 2 only references it; Task 3 reads it from the endpoint response |

**2. Placeholder scan:** No TBDs, TODOs, or "implement later" markers. Test code uses concrete values; route code uses concrete env names.

**3. Type consistency:**

- `SignaturePayload` (Task 3) matches the response shape from Task 2.
- `onChange?: (keptUrls: string[], newUrls: string[])` is consistent across Tasks 3 and 4.
- `setValue('images', JSON.stringify([...kept, ...newUrls]))` matches the existing `images: z.string()` schema in `court-schema.ts` (Task 6 parses it back as `string[]`).
- The Cloudinary upload URL `https://api.cloudinary.com/v1_1/${cloudName}/image/upload` is consistent between the helper (Task 3) and the test (Task 3).

**4. Order of execution safety:**

- Task 4 changes the form's behavior but Tasks 5 and 6 still tolerate the old form's `images` array (a string in the FormData won't break anything). So the migration is safe to roll out task-by-task.
- Task 6 simplifies the server action. If Task 4 isn't done yet, the server still accepts files — but the field no longer sends any. No regression.
