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
  // Derive extension from MIME type (jpeg→jpg, png→png, webp→webp, etc.)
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
  // url is like `/uploads/courts/uuid.jpg`
  const relativePath = url.startsWith('/') ? url.slice(1) : url;
  const filePath = join(process.cwd(), 'public', relativePath);

  try {
    await unlink(filePath);
  } catch (err: unknown) {
    if (err instanceof Error && 'code' in err && err.code !== 'ENOENT') {
      throw err;
    }
    // ENOENT → already gone; swallow silently
  }
}
