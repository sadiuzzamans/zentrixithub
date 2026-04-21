import nodemailer from 'nodemailer';
import Contact from '../models/Contact.js';

// ✅ email validation
const validateEmail = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

// ✅ phone validation (optional)
const validatePhone = phone => !phone || /^[0-9+\-\s()]{7,20}$/.test(phone);

// ✅ escape html
const escapeHtml = value => {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

// ✅ line break convert
const formatMultilineText = value => escapeHtml(value).replace(/\n/g, '<br/>');

// ✅ transporter create
const createTransporter = () => {
  const { EMAIL_HOST, EMAIL_PORT, EMAIL_SECURE, EMAIL_USER, EMAIL_PASS } =
    process.env;

  if (!EMAIL_HOST || !EMAIL_PORT || !EMAIL_USER || !EMAIL_PASS) {
    console.log('⚠️ Email config missing, mail will not send');
    return null;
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

// ✅ admin email template (light premium)
const buildAdminInquiryEmail = ({
  fullName,
  email,
  phone,
  service,
  budget,
  details,
}) => {
  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>New Contact Inquiry</title>
  </head>
  <body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:30px 10px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:650px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;">
            
            <tr>
              <td style="padding:28px 24px;text-align:center;background:#ffffff;border-bottom:1px solid #e2e8f0;">
                <div style="display:inline-block;padding:8px 16px;border-radius:999px;background:#ecfdf5;color:#16a34a;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">
                  Zentrix IT Hub
                </div>
                <h1 style="margin:14px 0 6px;font-size:28px;line-height:1.2;color:#0f172a;">
                  New Contact Inquiry
                </h1>
                <p style="margin:0;color:#64748b;font-size:14px;line-height:1.7;">
                  A new lead has been submitted from your website contact form.
                </p>
              </td>
            </tr>

            <tr>
              <td style="padding:24px;">

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;">
                  <tr>
                    <td style="padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;font-size:14px;line-height:1.8;color:#0f172a;">
                      <strong>Name:</strong> ${escapeHtml(fullName)}
                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;">
                  <tr>
                    <td style="padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;font-size:14px;line-height:1.8;color:#0f172a;">
                      <strong>Email:</strong> ${escapeHtml(email)}
                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;">
                  <tr>
                    <td style="padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;font-size:14px;line-height:1.8;color:#0f172a;">
                      <strong>Phone:</strong> ${escapeHtml(phone || 'Not provided')}
                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;">
                  <tr>
                    <td style="padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;font-size:14px;line-height:1.8;color:#0f172a;">
                      <strong>Service:</strong> ${escapeHtml(service)}
                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:12px;">
                  <tr>
                    <td style="padding:14px 16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;font-size:14px;line-height:1.8;color:#0f172a;">
                      <strong>Budget:</strong> ${escapeHtml(budget || 'Not specified')}
                    </td>
                  </tr>
                </table>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td style="padding:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;font-size:14px;line-height:1.8;color:#0f172a;">
                      <strong>Project Details:</strong><br /><br />
                      ${formatMultilineText(details)}
                    </td>
                  </tr>
                </table>

              </td>
            </tr>

            <tr>
              <td style="padding:18px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
                <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
                  This email was sent automatically from your website contact form.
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

// ✅ user confirmation template (light premium)
const buildUserConfirmationEmail = ({ fullName, service, budget }) => {
  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Message Received</title>
  </head>
  <body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:30px 10px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:650px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid #e2e8f0;">
            
            <tr>
              <td style="padding:32px 24px;text-align:center;background:linear-gradient(135deg,#ffffff 0%,#f8fafc 100%);border-bottom:1px solid #e2e8f0;">
                <div style="display:inline-block;padding:8px 16px;border-radius:999px;background:#ecfdf5;color:#16a34a;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">
                  Zentrix IT Hub
                </div>
                <h1 style="margin:14px 0 8px;font-size:30px;line-height:1.2;color:#0f172a;">
                  Message Received
                </h1>
                <p style="margin:0;color:#64748b;font-size:14px;line-height:1.7;">
                  Thank you for contacting us. Your request has been received successfully.
                </p>
              </td>
            </tr>

            <tr>
              <td style="padding:28px 24px;">
                <p style="margin:0 0 14px;font-size:15px;line-height:1.8;color:#334155;">
                  Hello <strong>${escapeHtml(fullName)}</strong>,
                </p>

                <p style="margin:0 0 14px;font-size:15px;line-height:1.8;color:#475569;">
                  We appreciate your interest in <strong>Zentrix IT Hub</strong>. Our team will review your request and get back to you as soon as possible.
                </p>

                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;">
                  <tr>
                    <td style="padding:18px;">
                      <p style="margin:0 0 10px;font-size:13px;color:#16a34a;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;">
                        Submission Summary
                      </p>
                      <p style="margin:0 0 8px;font-size:14px;line-height:1.8;color:#0f172a;">
                        <strong>Service:</strong> ${escapeHtml(service)}
                      </p>
                      <p style="margin:0;font-size:14px;line-height:1.8;color:#0f172a;">
                        <strong>Budget:</strong> ${escapeHtml(budget || 'Not specified')}
                      </p>
                    </td>
                  </tr>
                </table>

                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
                  <tr>
                    <td align="center" style="background:#16a34a;border-radius:999px;">
                      <a
                        href="https://zentrixithub.com"
                        style="display:inline-block;padding:13px 24px;color:#ffffff;text-decoration:none;font-size:14px;font-weight:700;"
                      >
                        Visit Website
                      </a>
                    </td>
                  </tr>
                </table>

                <p style="margin:22px 0 0;font-size:14px;line-height:1.8;color:#64748b;text-align:center;">
                  We look forward to working with you.
                </p>
              </td>
            </tr>

            <tr>
              <td style="padding:18px 24px;background:#f8fafc;border-top:1px solid #e2e8f0;text-align:center;">
                <p style="margin:0;font-size:12px;line-height:1.6;color:#64748b;">
                  © ${new Date().getFullYear()} Zentrix IT Hub. All rights reserved.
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

// ==============================
// 📩 Submit Contact
// ==============================
export const submitContact = async (req, res, next) => {
  try {
    const { fullName, email, phone, service, budget, details } = req.body;

    const cleanFullName = fullName?.trim();
    const cleanEmail = email?.trim().toLowerCase();
    const cleanPhone = phone?.trim();
    const cleanService = service?.trim();
    const cleanBudget = budget?.trim();
    const cleanDetails = details?.trim();

    // ❌ validation
    if (!cleanFullName || !cleanEmail || !cleanService || !cleanDetails) {
      res.status(400);
      throw new Error('Full name, email, service, and details are required');
    }

    if (!validateEmail(cleanEmail)) {
      res.status(400);
      throw new Error('Invalid email address');
    }

    if (!validatePhone(cleanPhone)) {
      res.status(400);
      throw new Error('Invalid phone number');
    }

    // ✅ save to DB
    const inquiry = await Contact.create({
      fullName: cleanFullName,
      email: cleanEmail,
      phone: cleanPhone || '',
      service: cleanService,
      budget: cleanBudget || '',
      details: cleanDetails,
    });

    // ==========================
    // 📧 Email Send (Optional)
    // ==========================
    const transporter = createTransporter();

    if (transporter) {
      const fromName = process.env.MAIL_FROM_NAME || 'Zentrix IT Hub';
      const fromAddress =
        process.env.MAIL_FROM_ADDRESS || process.env.EMAIL_USER;
      const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER;

      const adminHtml = buildAdminInquiryEmail({
        fullName: cleanFullName,
        email: cleanEmail,
        phone: cleanPhone,
        service: cleanService,
        budget: cleanBudget,
        details: cleanDetails,
      });

      const userHtml = buildUserConfirmationEmail({
        fullName: cleanFullName,
        service: cleanService,
        budget: cleanBudget,
      });

      // 👉 admin mail
      await transporter.sendMail({
        from: `"${fromName}" <${fromAddress}>`,
        to: adminEmail,
        replyTo: cleanEmail,
        subject: `New Contact Inquiry from ${cleanFullName}`,
        html: adminHtml,
        text: `
New Contact Inquiry

Name: ${cleanFullName}
Email: ${cleanEmail}
Phone: ${cleanPhone || 'Not provided'}
Service: ${cleanService}
Budget: ${cleanBudget || 'Not specified'}
Details: ${cleanDetails}
        `.trim(),
      });

      // 👉 user confirmation mail
      await transporter.sendMail({
        from: `"${fromName}" <${fromAddress}>`,
        to: cleanEmail,
        subject: 'We received your message successfully',
        html: userHtml,
        text: `
Hello ${cleanFullName},

Thank you for contacting Zentrix IT Hub.
We received your message successfully.

Service: ${cleanService}
Budget: ${cleanBudget || 'Not specified'}

Our team will get back to you soon.
        `.trim(),
      });
    }

    // ✅ response
    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: inquiry,
    });
  } catch (error) {
    next(error);
  }
};

// ==============================
// 📥 Get All Contacts (Admin)
// ==============================
export const getAllContacts = async (req, res, next) => {
  try {
    const contacts = await Contact.find().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: contacts.length,
      data: contacts,
    });
  } catch (error) {
    next(error);
  }
};
