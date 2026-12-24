import nodemailer from 'nodemailer'
import { config } from '../config/env.js'

export function createEmailTransport() {
  if (!config.smtpHost || !config.smtpUser || !config.smtpPassword || !config.smtpFrom) {
    throw new Error(
      'SMTP_HOST, SMTP_USER, SMTP_PASSWORD, and SMTP_FROM must be configured to send email.',
    )
  }

  return nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    auth: { user: config.smtpUser, pass: config.smtpPassword },
  })
}

export async function sendEmail({ to, subject, text, html }) {
  if (!to || !subject || (!text && !html)) {
    throw new Error('Email recipient, subject, and message content are required.')
  }

  return createEmailTransport().sendMail({
    from: config.smtpFrom,
    to,
    subject,
    text,
    html,
  })
}
