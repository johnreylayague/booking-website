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
  const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET ?? '';

  const signature = cloudinary.utils.api_sign_request(
    {
      folder: FOLDER,
      timestamp,
      upload_preset: uploadPreset,
    },
    process.env.CLOUDINARY_API_SECRET ?? ''
  );

  return NextResponse.json({
    cloudName: process.env.CLOUDINARY_CLOUD_NAME ?? '',
    apiKey: process.env.CLOUDINARY_API_KEY ?? '',
    timestamp,
    signature,
    folder: FOLDER,
    uploadPreset,
  });
}
