/**
 * Cloudinary file storage helper — all file I/O routes through here.
 * Swap the implementation body for R2/S3/etc. without touching call sites.
 *
 * @module upload
 */

import 'server-only';

import { v2 as cloudinary } from 'cloudinary';

import { MAX_FILE_SIZE, MAX_FILE_SIZE_LABEL } from '@/constants/upload';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const FOLDER = 'courts';

/**
 * Returns an error message if the file is invalid, or null if valid.
 * Checks MIME starts with `image/` and file size is within `MAX_FILE_SIZE`.
 */
export function validateImage(file: File): string | null {
  if (!file.type.startsWith('image/')) {
    return `File "${file.name}" is not an image.`;
  }
  if (file.size > MAX_FILE_SIZE) {
    return `File "${file.name}" exceeds the ${MAX_FILE_SIZE_LABEL} limit.`;
  }
  return null;
}

/**
 * Uploads a file to Cloudinary under the `courts/` folder.
 * Returns the secure CDN URL, e.g. `https://res.cloudinary.com/<cloud>/image/upload/v.../courts/<uuid>.jpg`.
 */
export async function saveFile(file: File): Promise<string> {
  const buffer = Buffer.from(await file.arrayBuffer());
  return new Promise<string>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: FOLDER, resource_type: 'image' },
      (err, result) => {
        if (err || !result) {
          reject(err ?? new Error('Upload failed'));
          return;
        }
        resolve(result.secure_url);
      }
    );
    stream.end(buffer);
  });
}

/**
 * Deletes a file from Cloudinary given its CDN URL.
 * Swallows 404 (already gone) silently.
 */
export async function deleteFile(url: string): Promise<void> {
  const publicId = extractPublicId(url);
  if (!publicId) return;

  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (err: unknown) {
    const httpErr = err as { http_code?: number } | undefined;
    if (httpErr?.http_code === 404) return;
    throw err;
  }
}

/**
 * Extracts the Cloudinary public_id from a secure_url.
 * Handles URLs in the form:
 *   https://res.cloudinary.com/<cloud>/image/upload/v<ver>/courts/<uuid>.<ext>
 */
function extractPublicId(url: string): string | null {
  const m = url.match(/\/image\/upload\/(?:v\d+\/)?(.+?)(?:\.[a-zA-Z0-9]+)?$/);
  return m ? decodeURIComponent(m[1]) : null;
}
