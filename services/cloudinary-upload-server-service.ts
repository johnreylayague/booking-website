/**
 * Cloudinary file storage helper — all file I/O routes through here.
 * Swap the implementation body for R2/S3/etc. without touching call sites.
 *
 * @module upload
 */

import 'server-only';

import { v2 as cloudinary } from 'cloudinary';
import {
  ActionResult,
  type SuccessResult,
  type UnexpectedResult,
} from '@/utils/action-result';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

export type CloudinaryDeleteResult = SuccessResult<null> | UnexpectedResult;

export type CloudinaryDeleteResponse = {
  result: 'ok' | 'not found';
};

/**
 * Deletes a file from Cloudinary given its CDN URL.
 * Returns UnexpectedResult on failure (404 is treated as success since already gone).
 */
export async function deleteFile(url: string): Promise<CloudinaryDeleteResult> {
  const publicId = extractPublicId(url);
  if (!publicId) {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'Could not extract public ID from URL.',
    };
  }

  try {
    const result = (await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
    })) as CloudinaryDeleteResponse;

    if (result.result === 'not found') {
      return {
        type: ActionResult.SUCCESS,
        data: null,
        message: 'Image already deleted.',
      };
    }

    return {
      type: ActionResult.SUCCESS,
      data: null,
      message: 'Image deleted.',
    };
  } catch {
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'Delete failed.',
    };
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
