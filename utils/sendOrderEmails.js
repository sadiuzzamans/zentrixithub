import nodemailer from 'nodemailer';
import { generateInvoicePdfBuffer } from './generateInvoicePdf.js';

const safe = value => {
  if (value === null || value === undefined) return '';
  return String(value);
};

const escapeHtml = value => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

const formatDate = value => {
  const date = value ? new Date(value) : new Date();

  return date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

const formatPaymentMethod = method => {
  const value = safe(method).toLowerCase();

  if (value === 'bkash') return 'bKash';
  if (value === 'nagad') return 'Nagad';
  if (value === 'rocket') return 'Rocket';
  if (value === 'bank') return 'Bank Transfer';
  if (value === 'manual') return 'Manual Payment';

  return value
    ? value.charAt(0).toUpperCase() + value.slice(1)
    : 'Manual Payment';
};

const createTransporter = () => {
  const { EMAIL_HOST, EMAIL_PORT, EMAIL_SECURE, EMAIL_USER, EMAIL_PASS } =
    process.env;

  if (!EMAIL_HOST || !EMAIL_PORT || !EMAIL_USER || !EMAIL_PASS) {
    throw new Error('Email configuration is missing in environment variables');
  }

  return nodemailer.createTransport({
    host: EMAIL_HOST,
    port: Number(EMAIL_PORT),
    secure: EMAIL_SECURE === 'true',
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_PASS,
    },
  });
};

const getMailConfig = () => {
  return {
    fromName: process.env.MAIL_FROM_NAME || 'Zentrix IT Hub',
    fromAddress: process.env.MAIL_FROM_ADDRESS || process.env.EMAIL_USER,
    adminEmail: process.env.ADMIN_EMAIL || process.env.EMAIL_USER,
    companyName: process.env.COMPANY_NAME || 'Zentrix IT Hub',
    companyWebsite: process.env.COMPANY_WEBSITE || 'https://yourdomain.com',
    companySupportEmail:
      process.env.COMPANY_SUPPORT_EMAIL ||
      process.env.COMPANY_EMAIL ||
      process.env.MAIL_FROM_ADDRESS ||
      process.env.EMAIL_USER,
  };
};

const buildEmailLayout = ({
  preheader,
  title,
  subtitle,
  bodyContent,
  footer,
}) => {
  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;">
      ${escapeHtml(preheader)}
    </div>

    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:30px 10px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:680px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;">
            
            <tr>
              <td style="padding:30px 24px;text-align:center;background:#ffffff;border-bottom:1px solid #e2e8f0;">
                <div style="display:inline-block;padding:8px 16px;border-radius:999px;background:#ecfdf5;color:#16a34a;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">
                  ${escapeHtml(process.env.COMPANY_NAME || 'Zentrix IT Hub')}
                </div>

                <h1 style="margin:14px 0 8px;font-size:30px;line-height:1.2;color:#0f172a;">
                  ${escapeHtml(title)}
                </h1>

                <p style="margin:0;color:#64748b;font-size:14px;line-height:1.7;">
                  ${escapeHtml(subtitle)}
                </p>
              </td>
            </tr>

            <tr>
              <td style="padding:28px 24px;">
                ${bodyContent}
              </td>
            </tr>

            <tr>
              <td style="padding:18px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
                <p style="margin:0;font-size:12px;line-height:1.7;color:#64748b;">
                  ${footer}
                </p>
              </td>
            </tr>

          </table>
        </td>
      </tr>
    </table>
  </body>
  </html>
  `;
};

const buildInfoCard = rows => {
  const html = rows
    .map(
      row => `
      <tr>
        <td style="padding:13px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;font-size:14px;line-height:1.8;color:#0f172a;">
          <strong>${escapeHtml(row.label)}:</strong> ${row.isHtml ? row.value : escapeHtml(row.value)}
        </td>
      </tr>
      <tr><td height="10"></td></tr>
    `,
    )
    .join('');

  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      ${html}
    </table>
  `;
};

const buildPendingUserEmail = order => {
  const { companyName, companyWebsite, companySupportEmail } = getMailConfig();

  return buildEmailLayout({
    preheader: `Payment request received for ${order.packageName}`,
    title: 'Payment Request Received',
    subtitle:
      'Your payment request has been submitted successfully and is now pending manual verification.',
    bodyContent: `
      <p style="margin:0 0 14px;font-size:15px;line-height:1.8;color:#334155;">
        Hello <strong>${escapeHtml(order.customerName)}</strong>,
      </p>

      <p style="margin:0 0 18px;font-size:15px;line-height:1.8;color:#475569;">
        We have received your payment request for <strong>${escapeHtml(
          order.packageName,
        )}</strong>. Our team will verify your transaction details shortly.
      </p>

      ${buildInfoCard([
        { label: 'Order Number', value: order.orderNumber },
        { label: 'Customer Name', value: order.customerName },
        { label: 'Customer Email', value: order.customerEmail },
        { label: 'Package Name', value: order.packageName },
        {
          label: 'Amount',
          value: `${order.amount} ${order.currency || 'BDT'}`,
        },
        {
          label: 'Payment Method',
          value: formatPaymentMethod(order.paymentMethod),
        },
        { label: 'Transaction ID', value: order.transactionId },
        { label: 'Payment Status', value: 'Pending Verification' },
        { label: 'Submitted Date', value: formatDate(order.createdAt) },
      ])}

      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px auto 0;">
        <tr>
          <td align="center" style="background:#16a34a;border-radius:999px;">
            <a
              href="${escapeHtml(companyWebsite)}"
              style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;"
            >
              Visit Website
            </a>
          </td>
        </tr>
      </table>

      <p style="margin:22px 0 0;font-size:14px;line-height:1.8;color:#64748b;text-align:center;">
        If you submitted incorrect payment details, please contact us at
        <strong>${escapeHtml(companySupportEmail)}</strong>.
      </p>
    `,
    footer: `This is an automated update from ${escapeHtml(companyName)}.`,
  });
};

const buildAdminPaymentRequestEmail = order => {
  return buildEmailLayout({
    preheader: `New manual payment request from ${order.customerName}`,
    title: 'New Payment Verification Request',
    subtitle:
      'A customer has submitted a manual payment request and is awaiting review.',
    bodyContent: `
      <p style="margin:0 0 18px;font-size:15px;line-height:1.8;color:#475569;">
        A new payment request has been received through your checkout system. Review the details below and approve or reject it from the admin dashboard.
      </p>

      ${buildInfoCard([
        { label: 'Order Number', value: order.orderNumber },
        { label: 'Customer Name', value: order.customerName },
        { label: 'Customer Email', value: order.customerEmail },
        {
          label: 'Customer Phone',
          value: order.customerPhone || 'Not provided',
        },
        { label: 'Package Name', value: order.packageName },
        {
          label: 'Package Category',
          value: order.packageCategory || 'General',
        },
        {
          label: 'Amount',
          value: `${order.amount} ${order.currency || 'BDT'}`,
        },
        {
          label: 'Payment Method',
          value: formatPaymentMethod(order.paymentMethod),
        },
        { label: 'Transaction ID', value: order.transactionId },
        { label: 'Sender Number', value: order.senderNumber || 'Not provided' },
        { label: 'Payment Status', value: 'Pending Verification' },
        { label: 'Submitted Date', value: formatDate(order.createdAt) },
        {
          label: 'Client Note',
          value: order.clientNote || 'No additional note',
        },
      ])}
    `,
    footer:
      'Admin action required: verify the transaction and update the order status.',
  });
};

const buildApprovedUserEmail = order => {
  const { companyName, companyWebsite } = getMailConfig();

  return buildEmailLayout({
    preheader: `Payment confirmed for ${order.packageName}`,
    title: 'Payment Confirmed',
    subtitle:
      'Your payment has been verified successfully. Your invoice is attached to this email.',
    bodyContent: `
      <p style="margin:0 0 14px;font-size:15px;line-height:1.8;color:#334155;">
        Hello <strong>${escapeHtml(order.customerName)}</strong>,
      </p>

      <p style="margin:0 0 18px;font-size:15px;line-height:1.8;color:#475569;">
        We are pleased to inform you that your payment has been verified successfully. Your order is now confirmed, and your invoice PDF is attached to this email.
      </p>

      ${buildInfoCard([
        { label: 'Order Number', value: order.orderNumber },
        { label: 'Invoice Number', value: order.invoiceNumber },
        { label: 'Package Name', value: order.packageName },
        {
          label: 'Amount Paid',
          value: `${order.amount} ${order.currency || 'BDT'}`,
        },
        {
          label: 'Payment Method',
          value: formatPaymentMethod(order.paymentMethod),
        },
        { label: 'Transaction ID', value: order.transactionId },
        { label: 'Payment Status', value: 'Confirmed' },
        {
          label: 'Payment Date',
          value: formatDate(order.paidAt || new Date()),
        },
      ])}

      <table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px auto 0;">
        <tr>
          <td align="center" style="background:#16a34a;border-radius:999px;">
            <a
              href="${escapeHtml(companyWebsite)}"
              style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;"
            >
              Go To Dashboard
            </a>
          </td>
        </tr>
      </table>

      <p style="margin:22px 0 0;font-size:14px;line-height:1.8;color:#64748b;text-align:center;">
        Thank you for choosing ${escapeHtml(companyName)}.
      </p>
    `,
    footer: `Invoice attached • ${escapeHtml(companyName)}`,
  });
};

const buildRejectedUserEmail = order => {
  const { companyName, companySupportEmail } = getMailConfig();

  return buildEmailLayout({
    preheader: `Payment request update for ${order.packageName}`,
    title: 'Payment Verification Update',
    subtitle:
      'We could not verify your submitted payment details at this time.',
    bodyContent: `
      <p style="margin:0 0 14px;font-size:15px;line-height:1.8;color:#334155;">
        Hello <strong>${escapeHtml(order.customerName)}</strong>,
      </p>

      <p style="margin:0 0 18px;font-size:15px;line-height:1.8;color:#475569;">
        We reviewed your payment request, but unfortunately we could not verify the submitted payment details.
      </p>

      ${buildInfoCard([
        { label: 'Order Number', value: order.orderNumber },
        { label: 'Package Name', value: order.packageName },
        {
          label: 'Amount',
          value: `${order.amount} ${order.currency || 'BDT'}`,
        },
        { label: 'Transaction ID', value: order.transactionId },
        { label: 'Payment Status', value: 'Rejected' },
        {
          label: 'Reason',
          value:
            order.rejectionReason ||
            'Transaction details could not be verified',
        },
      ])}

      <p style="margin:18px 0 0;font-size:14px;line-height:1.8;color:#64748b;">
        Please submit a new payment request with the correct transaction details or contact our support team at
        <strong>${escapeHtml(companySupportEmail)}</strong>.
      </p>
    `,
    footer: `This is an automated update from ${escapeHtml(companyName)}.`,
  });
};

export const sendPendingPaymentUserEmail = async order => {
  const transporter = createTransporter();
  const { fromName, fromAddress } = getMailConfig();

  await transporter.sendMail({
    from: `"${fromName}" <${fromAddress}>`,
    to: order.customerEmail,
    subject: `Payment Request Received • ${order.orderNumber}`,
    html: buildPendingUserEmail(order),
    text: `
Hello ${order.customerName},

We have received your payment request.

Order Number: ${order.orderNumber}
Package Name: ${order.packageName}
Amount: ${order.amount} ${order.currency || 'BDT'}
Payment Method: ${formatPaymentMethod(order.paymentMethod)}
Transaction ID: ${order.transactionId}
Status: Pending Verification

Our team will review your payment shortly.
    `.trim(),
  });
};

export const sendAdminPaymentRequestEmail = async order => {
  const transporter = createTransporter();
  const { fromName, fromAddress, adminEmail } = getMailConfig();

  await transporter.sendMail({
    from: `"${fromName}" <${fromAddress}>`,
    to: adminEmail,
    replyTo: order.customerEmail,
    subject: `New Payment Verification Request • ${order.orderNumber}`,
    html: buildAdminPaymentRequestEmail(order),
    text: `
New manual payment request received.

Order Number: ${order.orderNumber}
Customer Name: ${order.customerName}
Customer Email: ${order.customerEmail}
Customer Phone: ${order.customerPhone || 'Not provided'}
Package Name: ${order.packageName}
Amount: ${order.amount} ${order.currency || 'BDT'}
Payment Method: ${formatPaymentMethod(order.paymentMethod)}
Transaction ID: ${order.transactionId}
Sender Number: ${order.senderNumber || 'Not provided'}
Status: Pending Verification
    `.trim(),
  });
};

export const sendApprovedPaymentEmail = async order => {
  const transporter = createTransporter();
  const { fromName, fromAddress } = getMailConfig();

  const pdfBuffer = await generateInvoicePdfBuffer(order);

  await transporter.sendMail({
    from: `"${fromName}" <${fromAddress}>`,
    to: order.customerEmail,
    subject: `Payment Confirmed • ${order.invoiceNumber}`,
    html: buildApprovedUserEmail(order),
    text: `
Hello ${order.customerName},

Your payment has been verified successfully.

Order Number: ${order.orderNumber}
Invoice Number: ${order.invoiceNumber}
Package Name: ${order.packageName}
Amount Paid: ${order.amount} ${order.currency || 'BDT'}
Payment Method: ${formatPaymentMethod(order.paymentMethod)}
Transaction ID: ${order.transactionId}
Status: Confirmed

Your invoice PDF is attached with this email.
    `.trim(),
    attachments: [
      {
        filename: `invoice-${order.invoiceNumber}.pdf`,
        content: pdfBuffer,
        contentType: 'application/pdf',
      },
    ],
  });
};

export const sendRejectedPaymentEmail = async order => {
  const transporter = createTransporter();
  const { fromName, fromAddress } = getMailConfig();

  await transporter.sendMail({
    from: `"${fromName}" <${fromAddress}>`,
    to: order.customerEmail,
    subject: `Payment Verification Failed • ${order.orderNumber}`,
    html: buildRejectedUserEmail(order),
    text: `
Hello ${order.customerName},

We could not verify your payment request.

Order Number: ${order.orderNumber}
Package Name: ${order.packageName}
Amount: ${order.amount} ${order.currency || 'BDT'}
Transaction ID: ${order.transactionId}
Status: Rejected
Reason: ${order.rejectionReason || 'Transaction details could not be verified'}

Please submit the correct payment details again.
    `.trim(),
  });
};
