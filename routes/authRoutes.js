import express from 'express';
import {
  checkEmail,
  checkUsername,
  forgotPassword,
  getCurrentUser,
  loginUser,
  registerUser,
  requestEmailChange,
  resendVerificationEmail,
  resetPassword,
  verifyEmail,
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/register', registerUser);
router.post('/login', loginUser);
router.get('/verify-email', verifyEmail);
router.post('/resend-verification', resendVerificationEmail);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);
router.get('/check-username', checkUsername);
router.get('/check-email', checkEmail);
router.get('/me', getCurrentUser);
router.post('/request-email-change', protect, requestEmailChange);

export default router;
