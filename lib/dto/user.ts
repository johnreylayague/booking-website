/**
 * Lightweight session user — does NOT include permissions.
 * Permissions are fetched separately via getUserPermissions() / can().
 */
export interface SessionUserDTO {
  id: string;
  email: string;
  name: string;
}
