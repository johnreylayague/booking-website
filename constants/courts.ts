/**
 * Court-related constants shared across the app.
 * Add new court-related entries here rather than hardcoding literals.
 */

/** Fallback image shown when a court has no images. Served from /public. */
export const COURT_FALLBACK_IMAGE = '/no-image.png';

/** Cloudinary folder where court images are stored. Must match between the
 *  upload signature endpoint and any path that derives public_ids from URLs. */
export const COURTS_CLOUDINARY_FOLDER = 'courts';
