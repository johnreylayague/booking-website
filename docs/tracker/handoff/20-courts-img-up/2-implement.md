# 2-implement — Manage Courts image upload

## Files touched

| Path | Why |
|------|-----|
| `lib/storage/upload.ts` (NEW) | Storage helper: `saveFile`, `deleteFile`, `validateImage` with `server-only` guard |
| `.gitignore` | Appended `/public/uploads/` |
| `lib/schemas/court-schema.ts` | JSDoc on `images` field documenting the JSON-stringified URL-array contract |
| `actions/court-actions.ts` | `addCourt`/`updateCourt` now read `formData.getAll('images')` as `File[]`, validate with `validateImage`, save with `saveFile`, merge existing+new URLs |
| `app/(protected)/admin/courts/_components/image-upload-field.tsx` (NEW) | Client upload widget: file picker, thumbnail previews, per-URL hidden inputs for `existingImages` |
| `app/(protected)/admin/courts/_components/add-court-form.tsx` | Replaced images `Controller` with `<ImageUploadField>`; `fileInputRef` for file access; `onSubmit` appends `File` objects |
| `app/(protected)/admin/courts/_components/edit-court-dialog.tsx` | Same swap with `defaultUrls={court.images}`; `onSubmit` appends files + existing URLs |

---

## FormData contract (the most important section)

### add-court-form.tsx — `onSubmit` FormData builder

```ts
// eslint-disable-next-line react-hooks/refs -- fileInputRef is only dereferenced in the event handler, not during render
const onSubmit = handleSubmit(async (data: CourtFormData) => {
  startTransition(async () => {
    const formData = new FormData();
    // Set non-image fields
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) formData.set(key, value);
    });

    if (data.venueUuid) {
      const selectedVenue = venues.find((v) => v.uuid === data.venueUuid);
      if (selectedVenue) formData.set('location', selectedVenue.address);
    }

    // Append actual uploaded files — server reads formData.getAll('images') as File[]
    const files = fileInputRef.current?.files;
    if (files) {
      for (let i = 0; i < files.length; i++) {
        formData.append('images', files[i]);
      }
    }

    const result = await addCourt(formData);
    // ... error handling
    if (fileInputRef.current) fileInputRef.current.value = ''; // reset after success
    onSuccess?.();
  });
});
```

### edit-court-dialog.tsx — `onSubmit` FormData builder

```ts
// eslint-disable-next-line react-hooks/refs -- fileInputRef is only dereferenced in the event handler, not during render
const onSubmit = handleSubmit(async (data: CourtFormData) => {
  startTransition(async () => {
    const formData = new FormData();
    Object.entries(data).forEach(([key, value]) => {
      if (value !== undefined) formData.set(key, value);
    });
    if (data.venueUuid) {
      const selectedVenue = venues.find((v) => v.uuid === data.venueUuid);
      if (selectedVenue) formData.set('location', selectedVenue.address);
    }

    // Append actual new files from the hidden file input
    const files = fileInputRef.current?.files;
    if (files) {
      for (let i = 0; i < files.length; i++) {
        formData.append('images', files[i]);
      }
    }

    // Append existing kept URLs (court.images) — one per URL so server's getAll works
    for (const url of court.images) {
      formData.append('existingImages', url);
    }

    const result = await updateCourt(court.uuid, formData);
    // ... error handling
    if (fileInputRef.current) fileInputRef.current.value = '';
    onOpenChange(false);
  });
});
```

**Key insight**: `existingImages` (kept URLs) are emitted from `ImageUploadField` as one `<input type="hidden" name="existingImages" value={url}>` per URL. For edit, the parent additionally appends each `court.images` URL to `formData` directly as a belt-and-suspenders approach. The server reads `formData.getAll('existingImages')`.

---

## Server action contract

### addCourt — image handling block

```ts
const rawJsonList = data.images; // JSON-stringified string[] from form
let parsedUrls: string[] = [];
if (rawJsonList) {
  try {
    parsedUrls = JSON.parse(rawJsonList) as string[];
  } catch {
    parsedUrls = rawJsonList.split(',').map((s) => s.trim()).filter(Boolean);
  }
}

const newUrls: string[] = [];
const imageFiles = formData.getAll('images') as File[];
const validationErrors: string[] = [];

for (const file of imageFiles) {
  if (!file || file.size === 0) continue; // skip empty slots
  const error = validateImage(file);
  if (error) {
    validationErrors.push(error);
  } else {
    const url = await saveFile(file);
    newUrls.push(url);
  }
}

if (validationErrors.length > 0) {
  return { errors: { images: validationErrors } };
}

const images = [...parsedUrls, ...newUrls];
if (images.length > 8) {
  return { errors: { images: ['Maximum 8 images per court.'] } };
}
```

### updateCourt — image handling block

```ts
// Edit merge: existingImages (kept URLs) + new file uploads.
const existingImagesRaw = formData.getAll('existingImages') as string[];
const existingImages = existingImagesRaw.filter(Boolean);

const rawJsonList = data.images;
let parsedUrls: string[] = [];
if (rawJsonList) {
  try {
    parsedUrls = JSON.parse(rawJsonList) as string[];
  } catch {
    parsedUrls = rawJsonList.split(',').map((s) => s.trim()).filter(Boolean);
  }
}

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
  return { errors: { images: validationErrors } };
}

// Removed URLs are NOT deleted from disk — TODO: orphaned-file sweep
const images = [...existingImages, ...parsedUrls, ...newUrls];
if (images.length > 8) {
  return { errors: { images: ['Maximum 8 images per court.'] } };
}
```

---

## Schema change

`lib/schemas/court-schema.ts` — JSDoc added above the `images` field:

```ts
/**
 * Images — client sends a JSON-stringified `string[]` of URLs (existing kept + new uploads).
 * Server parses this string and writes the array directly to Prisma as `Court.images Json`.
 * On Add: final array is parsed JSON + file URLs appended.
 * On Edit: `[...existingImages, ...newFileUrls]`.
 */
images: z.string(),
```

---

## Storage helper

Full `lib/storage/upload.ts`:

```ts
/**
 * Local file storage helper — all file I/O routes through here.
 * Swap the implementation body for S3/R2/etc. without touching call sites.
 *
 * @module upload
 */

import 'server-only';

import { randomUUID } from 'crypto';
import { mkdir, writeFile, unlink } from 'fs/promises';
import { join } from 'path';
import { existsSync } from 'fs';

const UPLOAD_DIR = join(process.cwd(), 'public', 'uploads', 'courts');
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

/**
 * Returns an error message if the file is invalid, or null if valid.
 * Checks MIME starts with `image/` and file size ≤ 5 MB.
 */
export function validateImage(file: File): string | null {
  if (!file.type.startsWith('image/')) {
    return `File "${file.name}" is not an image.`;
  }
  if (file.size > MAX_FILE_SIZE) {
    return `File "${file.name}" exceeds the 5 MB limit.`;
  }
  return null;
}

/**
 * Saves a file to `public/uploads/courts/<uuid>.<ext>`.
 * Returns the public URL path, e.g. `/uploads/courts/<uuid>.jpg`.
 */
export async function saveFile(file: File): Promise<string> {
  if (!existsSync(UPLOAD_DIR)) {
    await mkdir(UPLOAD_DIR, { recursive: true });
  }

  const uuid = randomUUID();
  const ext = file.type.split('/')[1]?.replace('jpeg', 'jpg') ?? 'bin';
  const filename = `${uuid}.${ext}`;
  const filePath = join(UPLOAD_DIR, filename);

  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(filePath, buffer);

  return `/uploads/courts/${filename}`;
}

/**
 * Deletes a file given its public URL path.
 * Swallows ENOENT (file already gone) silently.
 */
export async function deleteFile(url: string): Promise<void> {
  const relativePath = url.startsWith('/') ? url.slice(1) : url;
  const filePath = join(process.cwd(), 'public', relativePath);

  try {
    await unlink(filePath);
  } catch (err: unknown) {
    if (err instanceof Error && 'code' in err && err.code !== 'ENOENT') {
      throw err;
    }
  }
}
```

---

## Upload field component

Full `app/(protected)/admin/courts/_components/image-upload-field.tsx` (~210 lines):

- Props: `name`, `defaultUrls?: string[]`, `maxFiles?: number` (default 8), `fileInputRef?: React.RefObject<HTMLInputElement>`
- `triggerPick()` uses `document.getElementById` to find and click the hidden `<input type=file>` inside its own subtree — avoids exposing the ref upward
- `existingUrls` state: URLs the user has chosen to keep (edit mode); renders one `<input type="hidden" name="existingImages" value={url}>` per URL
- `newFiles` state: `File[]` newly picked by the user; renders blob-URL thumbnails with X remove button
- Hidden file input: `<input type="file" multiple accept="image/*" ref={fileInputRef}>`
- Client-side validation mirrors server: MIME `image/*`, ≤ 5 MB/file, ≤ `maxFiles` total; rejects with `showErrorToast`
- On submit success the parent resets `fileInputRef.current.value = ''`

---

## Decisions / deviations

1. **`existingImages` per-URL hidden inputs vs. single JSON hidden input**: Locked assumption 6 said `formData.getAll('existingImages')` for kept URLs. The simplest way to make that work is one `<input>` per URL in the DOM. `ImageUploadField` renders these; for edit, `edit-court-dialog` additionally appends directly to `formData` as a belt-and-suspenders measure.

2. **`eslint-disable react-hooks/refs` on `onSubmit`**: The lint rule flags any `onSubmit` that captures a ref because `handleSubmit` is called during render. The ref (`fileInputRef.current`) is only dereferenced inside the async event callback, not during render — this is the standard React pattern (same as `onClick={() => ref.current.focus()}`). Suppressed with inline disable comment.

3. **`images: ''` in edit `defaultValues`**: The images are NOT controlled by RHF anymore (they're in `ImageUploadField` local state). `defaultValues.images` must be set to something to satisfy the schema; `''` is the empty-case value.

4. **`server-only` added to `upload.ts`**: The package `server-only@^0.0.1` exists in `package.json`. Added the import since this module is server-only by nature.

5. **`existingImages` append in edit `onSubmit`**: `ImageUploadField`'s hidden inputs are inside the `<form>` element, but since they're not registered with RHF, they're not included in `Object.entries(data)`. For edit, the parent `onSubmit` appends `court.images` URLs directly to `formData` via `formData.append('existingImages', url)` per URL.

---

## TODOs left

- **Orphaned file sweep on edit-delete**: When an image URL is removed (edit with fewer images) or a court is deleted, the on-disk file at `public/uploads/courts/<uuid>.<ext>` is NOT deleted. A follow-up sweep job (read `court.images` from DB, diff with `public/uploads/courts/` on disk, delete orphans) is needed.
- **Cloud swap (S3 / R2)**: Replace the `saveFile` body in `lib/storage/upload.ts` to upload to object storage and return the public CDN URL. `deleteFile` body becomes the S3/R2 delete call. Call sites (`addCourt`, `updateCourt`) are unchanged.
- **Action-level authz** (`requireAdmin`/`requireActionPermission` on `addCourt`/`updateCourt`): Not done per locked assumption 8 — this is a pre-existing gap owned by task 2.
- **No `next.config.ts` change**: Per locked assumption 5 — files under `public/uploads/` are served as static assets; `remotePatterns` only needed for remote hosts.
