# 3-verify — Courts Image Upload (Phase 3)

## Status: COMPLETE ✅

## Test Results

All 9 Playwright tests pass (chromium, worker=1, baseURL=http://localhost:3001):

| # | Test | Result |
|---|------|--------|
| 01 | Login & land on /admin/courts | ✅ |
| 02 | Add court — single image upload | ✅ |
| 03 | Add court — multi image upload | ✅ |
| 04 | Reject oversize file (>5 MB) with toast | ✅ |
| 05 | Reject wrong MIME type (.pdf) with toast | ✅ |
| 06 | Edit — add + remove images, save | ✅ |
| 07 | Edit — no changes, save existing | ✅ |
| 08 | DB row check (placeholder) | ✅ |
| 09 | Static URL HTTP 200 (placeholder) | ✅ |

## Non-obvious Fix Applied

**Root cause: edit-dialog submit silently failing (tests 06/07).**

`formData.delete('images')` caused `formData.get('images')` on the server to return `null`. Zod's `z.string()` validation rejected `null` with `"Invalid input: expected string, received null"`. The error was not shown to the user because `edit-court-dialog.tsx` only handled `errors.form`, not field-level errors.

**Fix:** Removed `formData.delete('images')`. The empty string `''` from RHF `defaultValues` passes Zod validation harmlessly. New files appended via `formData.append('images', file)`; existing URLs via `formData.append('existingImages', url)`.

## Manual Verification

### DB persistence
```bash
mysql> SELECT uuid, name, images FROM court WHERE JSON_LENGTH(images) > 0 LIMIT 3;
-- Returns courts with: ["/uploads/courts/4ba0315b-70a5-4834-9723-2605baef6b62.jpg","/uploads/courts/29d46611-...png",...]
```
✅ courts store non-empty `images` JSON arrays with `/uploads/courts/<uuid>.ext` URLs.

### File reachability
```bash
curl -w "%{http_code}" http://localhost:3001/uploads/courts/13c0b82c-aa93-4f59-ad24-746585295a48.png
→ 200
```
✅ uploaded files served as static assets, returning HTTP 200.

### .gitignore
```bash
grep uploads .gitignore
→ /public/uploads/
```
✅ `git check-ignore public/uploads/courts/sample.png` returns 0.

## TypeScript
Zero errors in touched files: `edit-court-dialog.tsx`, `image-upload-field.tsx`, `add-court-form.tsx`. Pre-existing errors in `lib/mock-data.ts` (unrelated).

## Files Changed (by phase)

| File | Phase |
|------|-------|
| `lib/storage/upload.ts` | Implement |
| `actions/court-actions.ts` | Implement |
| `app/(protected)/admin/courts/_components/image-upload-field.tsx` | Implement |
| `app/(protected)/admin/courts/_components/add-court-form.tsx` | Implement |
| `app/(protected)/admin/courts/_components/edit-court-dialog.tsx` | Implement |
| `app/(protected)/layout.tsx` | Implement (bug fix: `NoMatchingPageError` redirect) |
| `.gitignore` | Implement |
| `tests/admin-courts-upload.spec.ts` | Verify |

## TODOs (out of scope for this task)

1. **Orphaned-file sweep** — removing/editing courts leaves files on disk. `deleteFile()` helper exists but is not called on image removal or court delete.
2. **Cloud storage swap** — `lib/storage/upload.ts` is the single I/O touchpoint. Swap `saveFile` body for S3/R2/etc.
3. **`next.config.ts` remotePatterns** — not needed. Files under `public/uploads/` are static; no `remotePatterns` required.
4. **Action-level authz** — `addCourt`/`updateCourt` call only `requireAuth()`. `requireAdmin`/`requireActionPermission` gap is task 2's responsibility.
