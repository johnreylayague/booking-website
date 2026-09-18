/**
 * Cloudinary browser-side upload helpers.
 *
 * @module cloudinary-upload-service
 */

import { cloudinaryUploadUrl } from '@/constants/upload';
import {
  ActionResult,
  type SuccessResult,
  type UnauthorizedResult,
  type ForbiddenResult,
  type UnexpectedResult,
} from '@/utils/action-result';

export type CloudinarySignature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  uploadPreset: string;
};

export type FetchSignatureResult =
  | SuccessResult<CloudinarySignature>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export type CloudinaryUploadResult =
  | SuccessResult<string>
  | UnauthorizedResult
  | ForbiddenResult
  | UnexpectedResult;

export type CloudinaryUploadResponse = {
  asset_id: string;
  public_id: string;
  version: number;
  version_id: string;
  signature: string;
  width: number;
  height: number;
  format: string;
  resource_type: string;
  created_at: string;
  tags: string[];
  bytes: number;
  type: string;
  etag: string;
  placeholder: boolean;
  url: string;
  secure_url: string;
  asset_folder: string;
  display_name: string;
  original_filename: string;
  api_key: string;
};

export type CloudinaryUploadErrorResponse = {
  error: { message: string };
};

async function fetchSignature(): Promise<FetchSignatureResult> {
  const res = await fetch('/api/cloudinary/sign');
  if (!res.ok) {
    if (res.status === 401) {
      return {
        type: ActionResult.UNAUTHORIZED,
        data: null,
        message: 'You must be signed in to upload.',
      };
    }
    if (res.status === 403) {
      return {
        type: ActionResult.FORBIDDEN,
        data: null,
        message: 'You do not have permission to upload.',
      };
    }
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: 'Could not get upload signature.',
    };
  }
  const signature = (await res.json()) as CloudinarySignature;
  return {
    type: ActionResult.SUCCESS,
    data: signature,
    message: 'Signature obtained.',
  };
}

/**
 * Uploads a single file to Cloudinary using the server-signed preset.
 * Resolves with the Cloudinary secure_url of the uploaded asset.
 */
export async function uploadToCloudinary(
  file: File
): Promise<CloudinaryUploadResult> {
  const sig = await fetchSignature();
  if (sig.type !== ActionResult.SUCCESS) {
    return sig;
  }

  const form = new FormData();
  form.append('file', file);
  form.append('api_key', sig.data.apiKey);
  form.append('timestamp', String(sig.data.timestamp));
  form.append('signature', sig.data.signature);
  form.append('folder', sig.data.folder);
  form.append('upload_preset', sig.data.uploadPreset);

  const url = cloudinaryUploadUrl(sig.data.cloudName);
  const res = await fetch(url, { method: 'POST', body: form });

  if (!res.ok) {
    const body = (await res.json()) as CloudinaryUploadErrorResponse;
    return {
      type: ActionResult.UNEXPECTED,
      data: null,
      message: body.error.message || 'Upload failed.',
    };
  }

  const result = (await res.json()) as CloudinaryUploadResponse;
  const secureUrl = result.secure_url;

  return {
    type: ActionResult.SUCCESS,
    data: secureUrl,
    message: 'Upload complete.',
  };
}
