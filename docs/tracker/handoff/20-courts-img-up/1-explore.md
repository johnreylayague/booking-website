# 1-explore — Manage Courts image upload

## A. UI layer

**`app/(protected)/admin/courts/_components/add-court-form.tsx`**

- Images `<Input>` field: lines 223–239
  - Field label at line 229: `"Images URL"`
  - `<Input>` at lines 230–235 with `placeholder="https://example.com/image1.jpg, https://example.com/image2.jpg"`
- Default `images` value: line 46 — `images: 'https://example.com/court1.jpg'`
- FormData construction: lines 57–65
  ```ts
  const formData = new FormData();
  Object.entries(data).forEach(([key, value]) => {
    if (value !== undefined) formData.set(key, value);
  });
  if (data.venueUuid) {
    const selectedVenue = venues.find((v) => v.uuid === data.venueUuid);
    if (selectedVenue) formData.set('location', selectedVenue.address);
  }
  ```

**`app/(protected)/admin/courts/_components/edit-court-dialog.tsx`**

- Images `<Input>` field: lines 234–251
  - Field label at line 240: `"Images URL"`
  - `<Input>` at lines 241–245
- Edit defaultValues: line 57 — `images: court.images.join(', '),`
- FormData construction: lines 68–75 (identical pattern to add form)

**`app/(protected)/admin/courts/_components/court-actions-cell.tsx`**

- Pencil trigger: line 38
  ```tsx
  <Button variant="ghost" size="icon-sm" onClick={() => setEditOpen(true)}>
    <PencilIcon className="size-4" />
  </Button>
  ```
- `editOpen` state initialized at line 24: `const [editOpen, setEditOpen] = useState(false);`
- `EditCourtDialog` rendered at lines 53–59 with `open={editOpen}` and `onOpenChange={setEditOpen}`

## B. Server action layer

**`actions/court-actions.ts`**

- `addCourt`: lines 43–126
  - `formData.get('images')` read at line 51
  - Split to array at lines 79–81:
    ```ts
    const images = data.images
      ? data.images.split(',').map((s) => s.trim())
      : [];
    ```
  - Prisma `images` assignment at line 104: `images,` (passed as string array)
  - `revalidatePath('/admin/courts')` at line 119

- `updateCourt`: lines 128–190
  - `formData.get('images')` read at line 139
  - Split to array at lines 166:
    ```ts
    const images = data.images ? data.images.split(',').map((s) => s.trim()) : [];
    ```
  - Prisma `images` assignment at line 180: `images,`
  - `revalidatePath('/admin/courts')` at line 187

- `deleteCourt`: lines 192–203

## C. Schema layer

**`lib/schemas/court-schema.ts`**

- `images: z.string()`: line 14
- All form fields are `z.string()`; no file/File object validation exists

**`prisma/schema.prisma:46–75`**

- `Court.images`: line 53 — `images Json @default("[]")`
- `Court.amenities`: line 55 — `Json @default("[]")`
- `Court.rules`: line 56 — `Json @default("[]")`
- No migration needed per locked assumption 2

## D. Public / gitignore

**`public/` contents** — only 5 SVG files confirmed:
```
public/file.svg
public/globe.svg
public/next.svg
public/vercel.svg
public/window.svg
```
No `uploads/` directory exists.

**`.gitignore`** — does NOT mention `public/` or `public/uploads/`. The gitignore entries relevant to uploads are:
- line 52: `/tmp`
- lines 64: `.claude/worktrees/`

**Action required**: `public/uploads/` needs to be appended to `.gitignore` (locked assumption 4).

## E. Render consumers

**`components/shared/court-card.tsx`**

- Line 17: `const imageUrl = court.images?.[0] || DEFAULT_IMAGE;`
- `next/image` at lines 23–29 with `src={imageUrl}` — consumes `court.images` as `string[]`

**`components/shared/image-gallery.tsx`**

- Lines 20–32: `images.map((image, index) => ...)` iterating over `string[]`
- `next/image` at lines 23–30 with `src={image}` — consumes `court.images` as `string[]`

## F. Reusable utilities

**`lib/utils/toast-utils.ts`** — exports confirmed:
- `showSuccessToast` (line 20)
- `showErrorToast` (line 27)
- `showFormError` (line 34)
- `showDeleteSuccess` (line 38)
- `showEditSuccess` (line 48)

**`components/ui/field.tsx`** — exports confirmed (lines 227–238):
`Field`, `FieldLabel`, `FieldDescription`, `FieldError`, `FieldGroup`, `FieldLegend`, `FieldSeparator`, `FieldSet`, `FieldContent`, `FieldTitle`

**`components/ui/button.tsx`** — exports confirmed (line 58):
`Button`, `buttonVariants`

**`lib/types.ts`** — `Court.images: string[]` confirmed at line 15

**`components/ui/attachment.tsx`** — exists and is display-only. Exports (lines 197–207): `Attachment`, `AttachmentGroup`, `AttachmentMedia`, `AttachmentContent`, `AttachmentTitle`, `AttachmentDescription`, `AttachmentActions`, `AttachmentAction`, `AttachmentTrigger`. Has `state?: "idle" | "uploading" | "processing" | "error" | "done"` (line 36) — suitable for UI state display of upload progress.

**`lib/storage/`** — does NOT exist. No existing upload utility found anywhere in codebase.

## G. End-to-end flow

1. **Add Court** — `AddCourtForm` rendered in sheet/dialog → user fills fields → `onSubmit` (line 55) calls `handleSubmit` → `FormData` built via `Object.entries(data).forEach` (line 58) + `location` overwrite (line 64) → `addCourt(formData)` called (line 67) → `actions/court-actions.ts` `addCourt` reads `formData.get('images')` as comma-string (line 51) → splits to `string[]` (lines 79–81) → `prisma.court.create({ data: { ..., images, ... } })` (line 104) → `revalidatePath('/admin/courts')` (line 119)

2. **Edit Court** — pencil click triggers `setEditOpen(true)` (line 38 in `court-actions-cell.tsx`) → `EditCourtDialog` receives `open={editOpen}` → form renders with `defaultValues.images = court.images.join(', ')` (line 57) → `onSubmit` builds `FormData` identically → `updateCourt(court.uuid, formData)` (line 76) → `actions/court-actions.ts` `updateCourt` reads `formData.get('images')` as comma-string (line 139) → splits to array (line 166) → `prisma.court.update` (line 172) → `revalidatePath('/admin/courts')` (line 187)

3. **No `existingImages` transport** — `formData.getAll('images')` and `formData.getAll('existingImages')` do not exist in current codebase; the edit merge strategy (locked assumption 7) is not yet implemented.

## H. Unverified / surprises

1. **`next.config.ts`** — `remotePatterns` currently includes `example.com` (line 17). After local file upload to `public/uploads/courts/`, Next.js will serve these as static assets without any `remotePatterns` entry. The locked assumption 5 ("no next.config.ts change needed — local files served as static assets") is correct — no `remotePatterns` change required for `public/uploads/` local files.

2. **No `lib/storage/` directory** — confirmed absent. The storage helper does not exist yet.

3. **`formData.getAll('images')` absent** — current code uses `formData.get('images')` returning a single string. For multi-file upload, the client must use `<input type="file" multiple>` and server must use `formData.getAll('images')`. Neither exists yet.

4. **`existingImages` not implemented** — the edit merge strategy (locked assumption 7) requires a new `existingImages` FormData field and merge logic; confirmed absent.

5. **No upload validation in server actions** — no `validateImage`, no size/MIME checks in `court-actions.ts`.

6. **max 8 images limit** — not enforced anywhere in current code (schema, client, or server).

7. **`requireAuth()` presence** — confirmed at lines 44 and 132 in `court-actions.ts`. No authorization gap investigation done (out of scope per locked assumption 8).

## I. Confirmed assumptions

| # | Assumption | Status |
|---|-----------|--------|
| 1 | Storage abstraction `lib/storage/upload.ts` with `saveFile`, `deleteFile`, `validateImage` | ⚠️ partial — directory does not exist yet; structure matches locked assumption |
| 2 | No Prisma migration — `Court.images Json @default("[]")` | ✅ verified — `prisma/schema.prisma:53` |
| 3 | Limits: max 8 images, 5 MB/file, MIME `image/*` | ⚠️ partial — limits not yet enforced anywhere |
| 4 | `public/uploads/` appended to `.gitignore` | ⚠️ partial — `public/uploads/` does not exist; needs adding to `.gitignore` |
| 5 | No `next.config.ts` change for local static asset serving | ✅ verified — `public/uploads/` served as static; `remotePatterns` only for remote hosts |
| 6 | Form transport via `FormData`, `formData.getAll('images')`, `existingImages` | ⚠️ partial — current code uses `get('images')` string split; `getAll`/`existingImages` not present |
| 7 | Edit merge: `existingImages` + new uploads | ⚠️ partial — merge logic not yet implemented |
| 8 | No authz changes — `requireAuth()` only | ✅ verified — `requireAuth()` at `court-actions.ts:44,132` |
| 9 | No new shadcn components; build uploader inline | ✅ verified — `attachment.tsx` is display-only; no new component files needed |
