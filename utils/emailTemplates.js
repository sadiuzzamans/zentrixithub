export const wrapEmail = ({ title, body, accent = '#22d3ee' }) => `
  <div style="font-family:Arial,sans-serif;background:#061018;padding:32px;color:#ffffff;">
    <div style="max-width:640px;margin:auto;background:#0b1320;border:1px solid rgba(255,255,255,0.08);border-radius:24px;padding:32px;box-shadow:0 30px 80px rgba(0,0,0,0.35);">
      <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:${accent}22;border:1px solid ${accent}55;color:${accent};font-size:12px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;">Zentrix Secure Mail</div>
      <h2 style="margin:18px 0 12px;color:${accent};font-size:28px;line-height:1.2;">${title}</h2>
      <div style="color:rgba(255,255,255,.84);font-size:15px;line-height:1.8;">${body}</div>
      <p style="margin-top:24px;color:rgba(255,255,255,0.55);font-size:13px;">This is an automated message from your secure account system.</p>
    </div>
  </div>
`;

export const verificationEmailTemplate = ({ name, verifyUrl }) =>
  wrapEmail({
    title: 'Verify Your Email',
    body: `
      <p>Hello ${name || 'User'},</p>
      <p>Thanks for registering. Please verify your email address to activate your account.</p>
      <a href="${verifyUrl}" style="display:inline-block;margin:20px 0;padding:14px 24px;background:#22d3ee;color:#000;text-decoration:none;border-radius:999px;font-weight:700;">Verify Email</a>
      <p>If the button does not work, copy this link:</p>
      <p style="word-break:break-all;color:#a5f3fc;">${verifyUrl}</p>
      <p style="margin-top:24px;color:rgba(255,255,255,0.7);font-size:14px;">This link will expire in 24 hours.</p>
    `,
  });

export const passwordResetEmailTemplate = ({ name, resetUrl }) =>
  wrapEmail({
    title: 'Reset Your Password',
    accent: '#38bdf8',
    body: `
      <p>Hello ${name || 'User'},</p>
      <p>We received a request to reset your password. Click the button below to create a new password.</p>
      <a href="${resetUrl}" style="display:inline-block;margin:20px 0;padding:14px 24px;background:#38bdf8;color:#001018;text-decoration:none;border-radius:999px;font-weight:700;">Reset Password</a>
      <p>If you did not request this, you can ignore this email safely.</p>
      <p style="word-break:break-all;color:#bae6fd;">${resetUrl}</p>
      <p style="margin-top:24px;color:rgba(255,255,255,0.7);font-size:14px;">This link will expire in 30 minutes.</p>
    `,
  });

export const emailChangeVerificationTemplate = ({ name, verifyUrl, newEmail }) =>
  wrapEmail({
    title: 'Confirm Your New Email',
    accent: '#34d399',
    body: `
      <p>Hello ${name || 'User'},</p>
      <p>Your request to change your account email to <strong>${newEmail}</strong> was approved by admin.</p>
      <p>Please verify your new email by clicking the button below.</p>
      <a href="${verifyUrl}" style="display:inline-block;margin:20px 0;padding:14px 24px;background:#34d399;color:#00130d;text-decoration:none;border-radius:999px;font-weight:700;">Verify New Email</a>
      <p style="word-break:break-all;color:#bbf7d0;">${verifyUrl}</p>
      <p style="margin-top:24px;color:rgba(255,255,255,0.7);font-size:14px;">After verification, your login email will be updated automatically.</p>
    `,
  });

export const emailChangeRequestedAdminTemplate = ({ name, currentEmail, pendingEmail }) =>
  wrapEmail({
    title: 'Email Change Request Received',
    accent: '#f59e0b',
    body: `
      <p>A user submitted an email change request.</p>
      <p><strong>Name:</strong> ${name}</p>
      <p><strong>Current Email:</strong> ${currentEmail}</p>
      <p><strong>Requested Email:</strong> ${pendingEmail}</p>
      <p>Please review this request from the admin panel.</p>
    `,
  });
