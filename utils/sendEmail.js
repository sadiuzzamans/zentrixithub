import nodemailer from 'nodemailer';

let cachedTransporter = null;

const createTransporter = () => {
  const { EMAIL_HOST, EMAIL_PORT, EMAIL_SECURE, EMAIL_USER, EMAIL_PASS } =
    process.env;

  if (!EMAIL_HOST || !EMAIL_PORT || !EMAIL_USER || !EMAIL_PASS) {
    throw new Error(
      'Missing SMTP configuration. Please set EMAIL_HOST, EMAIL_PORT, EMAIL_USER and EMAIL_PASS.',
    );
  }

  return nodemailer.createTransport({
    host: EMAIL_HOST,
    port: Number(EMAIL_PORT),
    secure: String(EMAIL_SECURE) === 'true',
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_PASS,
    },
  });
};

const getTransporter = () => {
  if (!cachedTransporter) {
    cachedTransporter = createTransporter();
  }
  return cachedTransporter;
};

export const sendEmail = async ({ to, subject, html, text }) => {
  if (!to) {
    throw new Error('Email recipient is required');
  }

  const fromName = process.env.MAIL_FROM_NAME || process.env.COMPANY_NAME || 'Zentrix IT Hub';
  const fromAddress =
    process.env.MAIL_FROM_ADDRESS || process.env.EMAIL_USER;

  const info = await getTransporter().sendMail({
    from: `"${fromName}" <${fromAddress}>`,
    to,
    subject,
    html,
    text,
  });

  return info;
};
