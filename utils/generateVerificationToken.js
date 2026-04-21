import jwt from 'jsonwebtoken';

export const generateVerificationToken = user => {
  return jwt.sign(
    {
      userId: user._id,
      email: user.email,
      type: 'email-verification',
    },
    process.env.EMAIL_VERIFY_SECRET,
    { expiresIn: '1d' },
  );
};
