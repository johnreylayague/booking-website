export interface VerificationEmailProps {
  url: string;
  name: string;
}

export function renderVerificationEmail({ url, name }: VerificationEmailProps): string {
  return `
    <div style="font-family: system-ui, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px;">
      <h1 style="color: #111; font-size: 20px;">Verify your email</h1>
      <p>Hi ${escapeHtml(name)},</p>
      <p>Click the button below to verify your email address.</p>
      <p style="margin: 24px 0;">
        <a href="${escapeHtml(url)}" style="background: #111; color: #fff; padding: 12px 20px; border-radius: 8px; text-decoration: none; display: inline-block;">
          Verify email
        </a>
      </p>
      <p style="color: #666; font-size: 13px;">If you didn't sign up for this account, you can ignore this email.</p>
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
