import 'server-only';
import nodemailer from 'nodemailer';

const host = process.env.MAIL_HOST;
const port = Number(process.env.MAIL_PORT);
const secure = process.env.MAIL_SECURE === 'true';
const user = process.env.MAIL_USER;
const password = process.env.MAIL_PASSWORD;
const from = process.env.MAIL_FROM;

if (!host || !port || !user || !password || !from) {
  throw new Error(
    '[mailer] Required env vars missing: MAIL_HOST, MAIL_PORT, MAIL_USER, MAIL_PASSWORD, MAIL_FROM'
  );
}

const transporter = nodemailer.createTransport({
  host,
  port,
  secure,
  auth: { user, pass: password },
});

export interface SendMailInput {
  to: string;
  subject: string;
  html: string;
}

export async function sendMail({ to, subject, html }: SendMailInput): Promise<void> {
  await transporter.sendMail({ from, to, subject, html });
}
