# Direct Browser → Cloudinary Upload

**Date:** 2026-09-15
**Branch:** `court-download-size-error`
**Status:** Approved (2026-09-15)

## Problem

Court image uploads currently flow through a Next.js Server Action. The
server reads the file via FormData and streams it to Cloudinary using the
Cloudinary Node SDK with the API secret. This hits a server-side request-body
size limit when admins upload high-resolution images, surfacing as a
download/size-limit error to the user (see open issue 20, branch name).

## Goal

Move the byte transfer off the Next.js server entirely. The browser uploads
directly to Cloudinary; the Next.js server only signs the upload and stores
the resulting URLs.

## Non-goals

- Changing the DB schema. `Court.images` stays a JSON-stringified `string[]`
  of Cloudinary URLs.
- Changing the auth model. Admin permission gate already exists; we reuse it.
- Switching to a different storage provider.
- Adding upload progress UI (out of scope for this change; toasts on
  error/failure are sufficient).

## Approach: Signed Upload Preset

Use a **signed** Cloudinary upload preset. The browser asks the Next.js
server for a fresh signature, then uploads the file directly to Cloudinary
using that signature. The API secret never leaves the server.

### Why signed (not unsigned)

- Unsigned presets trust anyone who knows the preset name. If the preset
  leaks (browser bundle, network log, screenshot of devtools), anyone can
  upload to our bucket.
- Signed presets require the server to sign each upload with the API
  secret. The browser only ever sees a fresh, time-bounded signature.
- Server-side auth gating (`requirePermission(ADMIN_ACCESS)`) becomes the
  authoritative gate on who can request signatures.

## Data flow

```
[Admin picks file in ImageUploadField]
  └─ [uploadToCloudinary(file)]                       lib/client/cloudinary-upload.ts
       ├─ [GET /api/cloudinary/sign]                  app/api/cloudinary/sign/route.ts
       │     └─ requirePermission(ADMIN_ACCESS)       services/permission-service.ts
       │     └─ cloudinary.utils.api_sign_request()   using CLOUDINARY_API_SECRET (server-only)
       └─ [POST file → https://api.cloudinary.com/<cloud>/image/upload]
             └─ returns secure_url
                  └─ stored in component state as a "newUrl"
  └─ [form submit] → [addCourt / updateCourt server action]
       └─ reads JSON URL list from FormData, writes to Court.images
```

Server-side image cleanup on court edit/delete is unchanged: still uses the
Node SDK with the API secret (`deleteFile()` in `services/upload.ts`).

## Files changed

### New files

1. **`app/api/cloudinary/sign/route.ts`**
   - `GET` handler
   - Calls `requirePermission(AUTH_PERMISSIONS.ADMIN_ACCESS)`; returns 401/403
     if not authorized
   - Returns JSON:
     ```ts
     {
       cloudName: string,
       apiKey: string,
       timestamp: number,
       signature: string,
       folder: 'courts',
       uploadPreset: string
     }
     ```
   - Signature generated via `cloudinary.utils.api_sign_request(
  { timestamp, folder },
  process.env.CLOUDINARY_API_SECRET
)`
   - Cloudinary default signature expiry is 1 hour; no caching needed for
     this admin flow

2. **`lib/client/cloudinary-upload.ts`**
   - `uploadToCloudinary(file: File): Promise<string>`
   - Fetches `/api/cloudinary/sign`
   - Builds a `FormData` with: `file`, `api_key`, `timestamp`, `signature`,
     `folder`, `upload_preset`
   - POSTs to `https://api.cloudinary.com/<cloud>/image/upload`
   - Resolves with `result.secure_url`; rejects with a descriptive error
     on non-2xx

### Edited files

3. **`services/upload.ts`**
   - Keep `cloudinary.config()` (needed for `deleteFile`)
   - Keep `deleteFile()` and `extractPublicId()`
   - **Remove `saveFile()`** — no longer used
   - **Remove `validateImage()`** — moved to client (client already does
     this validation; server no longer needs to re-check because the server
     no longer handles bytes)

4. **`actions/court-actions.ts`**
   - Remove `saveFile`, `validateImage`, `deleteFile` imports _for the
     upload path_ — `deleteFile` stays imported because edit/delete flows
     still need it
   - `addCourt`: drop the `imageFiles` loop and `newUrls` accumulation;
     the JSON URL list in `data.images` is now the single source of truth
   - `updateCourt`: same — drop the `imageFiles` loop

5. **`app/(protected)/admin/courts/_components/image-upload-field.tsx`**
   - On file pick: call `uploadToCloudinary(file)` immediately
   - Store returned URL in `newUrls` state instead of `newFiles`
   - `onChange` callback signature becomes `(keptUrls, newUrls)` where
     `newUrls: string[]` (URLs, not `File`s)
   - On Cloudinary upload error, show a toast and do not add to state
   - Drop the per-file `URL.createObjectURL` preview generation; replace
     with the returned `secure_url` for the thumbnail `src`

6. **`.env.example`** and **`.env`**
   - Add `CLOUDINARY_UPLOAD_PRESET=booking_courts` alongside the existing
     `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET`
     — all server-only, no `NEXT_PUBLIC_` prefix. The sign endpoint returns
     `cloudName` and `uploadPreset` to the browser in its JSON response,
     so the client never needs them at build time.

### Cloudinary dashboard (one-time, manual, documented)

- Create upload preset named **`booking_courts`**
- Signing mode: **Signed**
- Folder: **`courts`**
- Allowed formats: images only
- Max file size: **5 MB** (matches `constants/upload.ts` MAX_FILE_SIZE)
- Incoming transformations: none (the courts form already constrains
  dimensions if needed)

### Untouched

- DB schema (`Court.images`)
- `services/permission-service.ts`, `constants/auth-permissions.ts`
- `constants/upload.ts` (still imported by client for size validation)
- `next.config.ts` (Cloudinary hostname already in `images.remotePatterns`)
- `deleteFile` call sites on court delete/edit

## Error handling

- **`/api/cloudinary/sign` returns 401/403**: client treats as auth failure,
  shows error toast, aborts upload
- **Cloudinary rejects upload** (4xx): client shows toast with Cloudinary's
  `error.message`, does not add URL to state
- **Network failure**: client shows generic "Upload failed" toast
- **Server action receives an invalid URL string** (defense in depth):
  reject during the existing Zod validation pass in `court-actions.ts`

## Security

- **API secret stays server-only.** Used only inside
  `app/api/cloudinary/sign/route.ts`, which is server-rendered.
- **No `NEXT_PUBLIC_*` env vars.** The sign endpoint returns `cloudName`,
  `apiKey`, and `uploadPreset` to the browser in its JSON response, so the
  client never reads them from `process.env` at build time.
- **Auth gate**: `/api/cloudinary/sign` requires `ADMIN_ACCESS`. The preset
  cannot be abused even if the signature endpoint is probed — non-admins
  get 403.
- **Signature window**: Cloudinary enforces timestamp freshness on signed
  uploads (default ~1 hour, configurable per preset). Client clock skew
  is handled by Cloudinary itself.

## Testing

- **Unit**: `lib/client/cloudinary-upload.ts` is small and pure-ish; manual
  test is sufficient (network calls + DOM).
- **E2E (Playwright)**:
  - Admin opens Add Court dialog → picks 1 image → submits → court row
    shows the uploaded image
  - Same flow for Edit Court
  - Negative: signed endpoint returns 403 for a customer-role user
    (covered by existing auth-gate tests if any; otherwise add one)
- **Manual**: confirm a >5 MB file is rejected client-side before hitting
  Cloudinary (size-limit toast appears)

## Out of scope (deferred)

- Upload progress bars
- Resumable uploads / chunking
- Switching to a different CDN
