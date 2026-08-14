export interface ResetPasswordEmailProps {
  url: string;
  name: string;
  expiresInMinutes: number;
}

export function renderResetPasswordEmail({
  url,
  name,
  expiresInMinutes,
}: ResetPasswordEmailProps): string {
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">
      <h1 style="color: #111; font-size: 20px;">Reset your password</h1>
      <p>Hi ${escapeHtml(name)},</p>
      <p>Click the button below to reset your password. This link expires in ${expiresInMinutes} minutes.</p>
      <p style="margin: 24px 0;">
        <a href="${escapeHtml(url)}" style="background: #111; color: #fff; padding: 12px 20px; border-radius: 8px; text-decoration: none; display: inline-block;">
          Reset password
        </a>
      </p>
      <p style="color: #666; font-size: 13px;">If you didn't request this, you can safely ignore this email.</p>
      <p style="color: #666; font-size: 13px;">Or copy this link: ${escapeHtml(url)}</p>
    </div>
  `;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
