import { cloudinaryUploadUrl } from '@/constants/upload';

export type CloudinarySignature = {
  cloudName: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  uploadPreset: string;
};

async function fetchSignature(): Promise<CloudinarySignature> {
  const res = await fetch('/api/cloudinary/sign');
  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('You must be signed in to upload.');
    }
    if (res.status === 403) {
      throw new Error('You do not have permission to upload.');
    }
    throw new Error('Could not get upload signature.');
  }
  const signature = (await res.json()) as CloudinarySignature;
  return signature;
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

  const url = cloudinaryUploadUrl(sig.cloudName);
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
