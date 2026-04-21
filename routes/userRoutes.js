import express from 'express';
import {
  approveEmailChangeRequest,
  changeEmailRequest,
  changeMyPassword,
  forgotPassword,
  getAllUsers,
  getEmailChangeRequests,
  getMyProfile,
  rejectEmailChangeRequest,
  resetPassword,
  updateMyProfile,
  verifyApprovedEmailChange,
} from '../controllers/userController.js';
import { protect } from '../middleware/authMiddleware.js';
import adminProtect from '../middleware/adminProtect.js';

const router = express.Router();

router.get('/me', protect, getMyProfile);
router.put('/me', protect, updateMyProfile);
router.put('/change-password', protect, changeMyPassword);

router.post('/forgot-password', forgotPassword);
router.put('/reset-password/:token', resetPassword);
router.post('/change-email-request', protect, changeEmailRequest);
router.get('/verify-approved-email-change/:token', verifyApprovedEmailChange);

router.get('/', adminProtect, getAllUsers);
router.get('/email-change-requests', adminProtect, getEmailChangeRequests);
router.put(
  '/:id/approve-email-change',
  adminProtect,
  approveEmailChangeRequest,
);
router.put('/:id/reject-email-change', adminProtect, rejectEmailChangeRequest);

export default router;
