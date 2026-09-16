/**
 * Upload constraints shared by the client-side picker and the server-side
 * validator.
 *
 * Both sides must agree: the client rejects oversized files before upload for
 * fast feedback, and `services/upload.ts` re-checks because a client limit is
 * not a security boundary. Importing the same constant keeps the two honest.
 */

/** Maximum size of a single uploaded image, in bytes. */
export const MAX_FILE_SIZE = 5 * 1024 * 1024;

/** Human-readable form of `MAX_FILE_SIZE`, for error messages. */
export const MAX_FILE_SIZE_LABEL = '5 MB';

/** Cloudinary folder where court images are stored. Must match between the
 *  upload signature endpoint and any path that derives public_ids from URLs. */
export const CLOUDINARY_FOLDER = 'courts';
