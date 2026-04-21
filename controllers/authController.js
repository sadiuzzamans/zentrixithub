import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { sendEmail } from '../utils/sendEmail.js';
import { generateVerificationToken } from '../utils/generateVerificationToken.js';
import {
  emailChangeRequestedAdminTemplate,
  emailChangeVerificationTemplate,
  passwordResetEmailTemplate,
  verificationEmailTemplate,
} from '../utils/emailTemplates.js';

const getClientUrl = () =>
  (process.env.CLIENT_URL || process.env.FRONTEND_URL || '').replace(/\/$/, '');

const buildUserPayload = user => ({
  _id: user._id,
  name: user.name,
  username: user.username,
  email: user.email,
  phone: user.phone,
  country: user.country,
  countryCode: user.countryCode,
  fullPhone: user.fullPhone,
  accountType: user.accountType,
  role: user.role,
  avatar: user.avatar,
  isVerified: user.isVerified,
  pendingEmail: user.pendingEmail || '',
  emailChangeStatus: user.emailChangeStatus || 'none',
});

export const sendApprovedEmailChangeVerification = async (
  user,
  approvedToken,
) => {
  const clientUrl = getClientUrl();
  if (!clientUrl) {
    throw new Error('CLIENT_URL or FRONTEND_URL is missing');
  }

  const verifyUrl = `${clientUrl}/verify-approved-email-change?token=${approvedToken}`;

  await sendEmail({
    to: user.pendingEmail,
    subject: 'Verify Your New Email Address',
    html: emailChangeVerificationTemplate({
      name: user.name,
      verifyUrl,
      newEmail: user.pendingEmail,
    }),
  });
};

export const registerUser = async (req, res) => {
  try {
    const {
      fullName,
      username,
      email,
      phone,
      password,
      accountType,
      country,
      countryCode,
    } = req.body;

    if (
      !fullName ||
      !username ||
      !email ||
      !password ||
      !phone ||
      !country ||
      !countryCode
    ) {
      return res.status(400).json({
        success: false,
        message:
          'Name, username, email, phone, country, country code and password are required.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const normalizedUsername = String(username).toLowerCase().trim();
    const cleanPhone = String(phone).replace(/\D/g, '');
    const cleanCountry = String(country).trim();
    const cleanCountryCode = String(countryCode).trim();
    const fullPhone = `${cleanCountryCode}${cleanPhone}`;

    const [existingUser, existingUsername, existingPhone] = await Promise.all([
      User.findOne({ email: normalizedEmail }),
      User.findOne({ username: normalizedUsername }),
      User.findOne({ fullPhone }),
    ]);

    if (existingUser) {
      return res
        .status(400)
        .json({ success: false, message: 'Email already registered.' });
    }

    if (existingUsername) {
      return res
        .status(400)
        .json({ success: false, message: 'Username already taken.' });
    }

    if (existingPhone) {
      return res.status(400).json({
        success: false,
        message: 'This phone number is already registered.',
      });
    }

    const user = await User.create({
      name: String(fullName).trim(),
      username: normalizedUsername,
      email: normalizedEmail,
      phone: cleanPhone,
      country: cleanCountry,
      countryCode: cleanCountryCode,
      fullPhone,
      password,
      accountType,
      isVerified: false,
    });

    const verifyToken = generateVerificationToken(user);
    user.verificationToken = verifyToken;
    user.verificationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    const clientUrl = getClientUrl();
    if (clientUrl) {
      const verifyUrl = `${clientUrl}/verify-email?token=${verifyToken}`;
      await sendEmail({
        to: user.email,
        subject: 'Verify Your Email Address',
        html: verificationEmailTemplate({ name: user.name, verifyUrl }),
      });
    }

    return res.status(201).json({
      success: true,
      message:
        'Registration successful. Please check your email to verify your account.',
      data: buildUserPayload(user),
    });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Registration failed.',
    });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const { token } = req.query;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'Verification token missing.',
      });
    }

    const decoded = jwt.verify(token, process.env.EMAIL_VERIFY_SECRET);

    if (decoded.type !== 'email-verification') {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification token.',
      });
    }

    const user = await User.findById(decoded.userId).select(
      '+verificationToken +verificationTokenExpires',
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    if (user.isVerified) {
      return res.status(200).json({
        success: true,
        message: 'Email already verified.',
        data: buildUserPayload(user),
      });
    }

    if (
      user.verificationToken &&
      user.verificationToken !== token
    ) {
      return res.status(400).json({
        success: false,
        message: 'Invalid verification link.',
      });
    }

    if (
      user.verificationTokenExpires &&
      new Date(user.verificationTokenExpires) < new Date()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Verification link has expired.',
      });
    }

    user.isVerified = true;
    user.verificationToken = '';
    user.verificationTokenExpires = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Email verified successfully.',
      data: buildUserPayload(user),
    });
  } catch (error) {
    console.error('Email verify error:', error);
    return res.status(400).json({
      success: false,
      message: 'Invalid or expired verification link.',
    });
  }
};

export const resendVerificationEmail = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res
        .status(400)
        .json({ success: false, message: 'Email is required.' });
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: 'User not found.' });
    }

    if (user.isVerified) {
      return res
        .status(400)
        .json({ success: false, message: 'Email is already verified.' });
    }

    const verifyToken = generateVerificationToken(user);
    user.verificationToken = verifyToken;
    user.verificationTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save();

    const clientUrl = getClientUrl();
    if (clientUrl) {
      const verifyUrl = `${clientUrl}/verify-email?token=${verifyToken}`;
      await sendEmail({
        to: user.email,
        subject: 'Resend Email Verification',
        html: verificationEmailTemplate({ name: user.name, verifyUrl }),
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Verification email sent again.',
    });
  } catch (error) {
    console.error('Resend verification error:', error);
    return res.status(500).json({
      success: false,
      message: 'Could not resend verification email.',
    });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;
    const normalizedEmail = String(email || '').toLowerCase().trim();

    if (!normalizedEmail || !password) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+password',
    );

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password.',
      });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        success: false,
        message: 'Please verify your email before logging in.',
      });
    }

    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
      },
    );

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      data: buildUserPayload(user),
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'Login failed.',
    });
  }
};

export const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;
    const normalizedEmail = String(email || '')
      .trim()
      .toLowerCase();

    if (!normalizedEmail) {
      return res
        .status(400)
        .json({ success: false, message: 'Email is required.' });
    }

    const user = await User.findOne({ email: normalizedEmail }).select(
      '+passwordResetToken +passwordResetExpires',
    );

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      user.passwordResetToken = crypto
        .createHash('sha256')
        .update(rawToken)
        .digest('hex');
      user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();

      const clientUrl = getClientUrl();
      if (clientUrl) {
        const resetUrl = `${clientUrl}/reset-password?token=${rawToken}`;
        await sendEmail({
          to: user.email,
          subject: 'Reset Your Password',
          html: passwordResetEmailTemplate({ name: user.name, resetUrl }),
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: 'If that email exists, a password reset link has been sent.',
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    return res.status(500).json({
      success: false,
      message: 'Could not process forgot password request.',
    });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;

    if (!token || !password) {
      return res.status(400).json({
        success: false,
        message: 'Token and new password are required.',
      });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters long.',
      });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      passwordResetToken: hashedToken,
      passwordResetExpires: { $gt: new Date() },
    }).select('+password +passwordResetToken +passwordResetExpires');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token.',
      });
    }

    user.password = password;
    user.passwordResetToken = '';
    user.passwordResetExpires = null;
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password reset successful. You can now log in.',
    });
  } catch (error) {
    console.error('Reset password error:', error);
    return res.status(500).json({
      success: false,
      message: 'Could not reset password.',
    });
  }
};

export const checkUsername = async (req, res) => {
  try {
    const { username } = req.query;

    if (!username) {
      return res
        .status(400)
        .json({ success: false, message: 'Username is required' });
    }

    const existing = await User.findOne({
      username: String(username).toLowerCase().trim(),
    });

    return res.status(200).json({ success: true, available: !existing });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Error checking username',
    });
  }
};

export const checkEmail = async (req, res) => {
  try {
    const { email } = req.query;

    if (!email) {
      return res
        .status(400)
        .json({ success: false, message: 'Email is required' });
    }

    const existing = await User.findOne({
      email: String(email).toLowerCase().trim(),
    });

    return res.status(200).json({ success: true, available: !existing });
  } catch {
    return res.status(500).json({
      success: false,
      message: 'Error checking email',
    });
  }
};

export const getCurrentUser = async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
      return res
        .status(401)
        .json({ success: false, message: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: 'User not found' });
    }

    return res.status(200).json({
      success: true,
      data: buildUserPayload(user),
    });
  } catch {
    return res.status(401).json({
      success: false,
      message: 'Invalid token',
    });
  }
};

export const requestEmailChange = async (req, res) => {
  try {
    const { newEmail } = req.body;
    const cleanNewEmail = String(newEmail || '')
      .trim()
      .toLowerCase();

    if (!cleanNewEmail) {
      return res.status(400).json({
        success: false,
        message: 'New email is required.',
      });
    }

    if (cleanNewEmail === req.user.email) {
      return res.status(400).json({
        success: false,
        message: 'New email must be different from current email.',
      });
    }

    const existing = await User.findOne({ email: cleanNewEmail });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'This email is already in use.',
      });
    }

    const user = await User.findById(req.user._id).select('+pendingEmailToken');
    user.pendingEmail = cleanNewEmail;
    user.pendingEmailToken = '';
    user.pendingEmailTokenExpires = null;
    user.emailChangeStatus = 'pending';
    user.emailChangeRequestedAt = new Date();
    user.emailChangeReviewedAt = null;
    user.emailChangeAdminNote = 'Waiting for admin approval.';
    await user.save();

    if (process.env.ADMIN_EMAIL) {
      await sendEmail({
        to: process.env.ADMIN_EMAIL,
        subject: 'New Email Change Request',
        html: emailChangeRequestedAdminTemplate({
          name: user.name,
          currentEmail: user.email,
          pendingEmail: cleanNewEmail,
        }),
      });
    }

    return res.status(200).json({
      success: true,
      message:
        'Email change request submitted. Please wait for admin approval.',
    });
  } catch (error) {
    console.error('Email change request error:', error);
    return res.status(500).json({
      success: false,
      message: 'Could not submit email change request.',
    });
  }
};
