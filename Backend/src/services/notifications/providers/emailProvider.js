import nodemailer from 'nodemailer';
import { env } from '../../../config/env.js';
import { logger } from '../../../config/logger.js';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!env.smtp.host || !env.smtp.user || !env.smtp.pass) {
    return null;
  }

  transporter = nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: {
      user: env.smtp.user,
      pass: env.smtp.pass,
    },
  });

  return transporter;
}

/**
 * Sends email notification via Nodemailer SMTP or safe console stub when SMTP is unconfigured.
 */
export async function defaultEmailProvider({ to, subject, text, html }) {
  if (!to) {
    throw new Error('Recipient email address is required');
  }

  const smtp = getTransporter();
  if (!smtp) {
    if (env.isProduction) throw new Error('Email delivery is not configured for production');
    logger.debug('[EMAIL-CONSOLE] Email simulated', { to, subject });
    return {
      provider: 'email-console',
      messageId: `email-sim-${Date.now()}`,
    };
  }

  const info = await smtp.sendMail({
    from: env.smtp.from,
    to,
    subject,
    text,
    html: html || `<p>${text}</p>`,
  });

  return {
    provider: 'smtp',
    messageId: info.messageId || '',
  };
}
