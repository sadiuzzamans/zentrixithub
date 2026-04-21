import crypto from 'crypto';
import User from '../models/User.js';
import { sendApprovedEmailChangeVerification } from './authController.js';

const publicUser = user => ({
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
  emailChangeRequestedAt: user.emailChangeRequestedAt,
  emailChangeReviewedAt: user.emailChangeReviewedAt,
  emailChangeAdminNote: user.emailChangeAdminNote || '',
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const getMyProfile = async (req, res, next) => {
  try {
    res.status(200).json({ success: true, data: publicUser(req.user) });
  } catch (error) {
    next(error);
  }
};

export const updateMyProfile = async (req, res, next) => {
  try {
    const { name, avatar, phone, country, countryCode } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    if (name) user.name = String(name).trim();
    if (typeof avatar === 'string') user.avatar = avatar;
    if (phone) user.phone = String(phone).replace(/\D/g, '');
    if (country) user.country = String(country).trim();
    if (countryCode) user.countryCode = String(countryCode).trim();
    if (phone || countryCode) {
      user.fullPhone = `${user.countryCode}${user.phone}`;
    }

    const duplicatePhoneUser = await User.findOne({
      _id: { $ne: user._id },
      fullPhone: user.fullPhone,
    });

    if (duplicatePhoneUser) {
      return res.status(400).json({
        success: false,
        message: 'This phone number is already in use by another account.',
      });
    }

    const updatedUser = await user.save();

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: publicUser(updatedUser),
    });
  } catch (error) {
    next(error);
  }
};

export const changeMyPassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select('+password');

    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password are required.',
      });
    }

    if (String(newPassword).length < 6) {
      return res.status(400).json({
        success: false,
        message: 'New password must be at least 6 characters.',
      });
    }

    const isMatch = await user.matchPassword(String(currentPassword));
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Current password is incorrect.',
      });
    }

    user.password = String(newPassword);
    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Password updated successfully.',
    });
  } catch (error) {
    next(error);
  }
};

export const forgotPassword = async (req, res, next) => {
  try {
    return res.status(410).json({
      success: false,
      message:
        'This route is deprecated. Use /api/auth/forgot-password instead.',
    });
  } catch (error) {
    next(error);
  }
};

export const resetPassword = async (req, res, next) => {
  try {
    return res.status(410).json({
      success: false,
      message:
        'This route is deprecated. Use /api/auth/reset-password instead.',
    });
  } catch (error) {
    next(error);
  }
};

export const changeEmailRequest = async (req, res, next) => {
  try {
    const { currentEmail, newEmail, reason } = req.body;

    const user = await User.findById(req.user._id).select('+pendingEmailToken');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    if (!currentEmail || !newEmail) {
      return res.status(400).json({
        success: false,
        message: 'Current email and new email are required.',
      });
    }

    const cleanCurrentEmail = String(currentEmail).trim().toLowerCase();
    const cleanNewEmail = String(newEmail).trim().toLowerCase();

    if (cleanCurrentEmail !== String(user.email).trim().toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: 'Current email does not match your account email.',
      });
    }

    if (cleanNewEmail === String(user.email).trim().toLowerCase()) {
      return res.status(400).json({
        success: false,
        message: 'New email cannot be same as current email.',
      });
    }

    const existingUser = await User.findOne({ email: cleanNewEmail });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'This new email is already in use.',
      });
    }

    user.pendingEmail = cleanNewEmail;
    user.pendingEmailToken = '';
    user.pendingEmailTokenExpires = null;
    user.emailChangeStatus = 'pending';
    user.emailChangeRequestedAt = new Date();
    user.emailChangeReviewedAt = null;
    user.emailChangeAdminNote =
      String(reason || '').trim() || 'Email change request submitted by user.';

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Email change request submitted successfully.',
      data: publicUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find().select('-password').sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      data: users.map(publicUser),
    });
  } catch (error) {
    next(error);
  }
};

export const getEmailChangeRequests = async (req, res, next) => {
  try {
    const users = await User.find({
      emailChangeStatus: 'pending',
      pendingEmail: { $ne: '' },
    })
      .select('-password')
      .sort({ emailChangeRequestedAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      data: users.map(publicUser),
    });
  } catch (error) {
    next(error);
  }
};

export const approveEmailChangeRequest = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select(
      '+pendingEmailToken +pendingEmailTokenExpires',
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    if (!user.pendingEmail) {
      return res.status(400).json({
        success: false,
        message: 'No pending email request found.',
      });
    }

    const emailOwner = await User.findOne({
      _id: { $ne: user._id },
      email: user.pendingEmail,
    });

    if (emailOwner) {
      return res.status(400).json({
        success: false,
        message: 'Requested new email is already used by another account.',
      });
    }

    const rawPendingEmailToken = crypto.randomBytes(32).toString('hex');
    const hashedPendingEmailToken = crypto
      .createHash('sha256')
      .update(rawPendingEmailToken)
      .digest('hex');

    user.pendingEmailToken = hashedPendingEmailToken;
    user.pendingEmailTokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    user.emailChangeStatus = 'approved';
    user.emailChangeReviewedAt = new Date();
    user.emailChangeAdminNote =
      req.body.adminNote ||
      'Approved by admin. Verification email sent to new address.';

    await user.save();

    await sendApprovedEmailChangeVerification(user, rawPendingEmailToken);

    return res.status(200).json({
      success: true,
      message: 'Email change approved. Verification mail sent to new email.',
      data: publicUser(user),
    });
  } catch (error) {
    next(error);
  }
};

export const verifyApprovedEmailChange = async (req, res) => {
  try {
    const token = req.params.token || req.query.token;

    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'Verification token missing.',
      });
    }

    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');

    const user = await User.findOne({
      pendingEmailToken: hashedToken,
    }).select('+pendingEmailToken +pendingEmailTokenExpires');

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or already used verification link.',
      });
    }

    if (
      !user.pendingEmailTokenExpires ||
      new Date(user.pendingEmailTokenExpires) < new Date()
    ) {
      return res.status(400).json({
        success: false,
        message: 'Verification link has expired.',
      });
    }

    if (!user.pendingEmail) {
      return res.status(400).json({
        success: false,
        message: 'No pending email found for this request.',
      });
    }

    const existingUser = await User.findOne({
      _id: { $ne: user._id },
      email: user.pendingEmail,
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'This email is already used by another account.',
      });
    }

    user.email = user.pendingEmail;
    user.pendingEmail = '';
    user.pendingEmailToken = '';
    user.pendingEmailTokenExpires = null;
    user.emailChangeStatus = 'none';
    user.emailChangeReviewedAt = new Date();
    user.isVerified = true;

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'New email verified successfully.',
      data: publicUser(user),
    });
  } catch (error) {
    console.error('Verify approved email change error:', error);
    return res.status(400).json({
      success: false,
      message: 'Invalid or expired verification link.',
    });
  }
};

export const rejectEmailChangeRequest = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select(
      '+pendingEmailToken +pendingEmailTokenExpires',
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found.',
      });
    }

    user.pendingEmail = '';
    user.pendingEmailToken = '';
    user.pendingEmailTokenExpires = null;
    user.emailChangeStatus = 'rejected';
    user.emailChangeReviewedAt = new Date();
    user.emailChangeAdminNote =
      req.body.adminNote || 'Email change request rejected by admin.';

    await user.save();

    return res.status(200).json({
      success: true,
      message: 'Email change request rejected.',
      data: publicUser(user),
    });
  } catch (error) {
    next(error);
  }
};
