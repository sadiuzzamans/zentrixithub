import express from 'express';
import {
  adminLogin,
  getAdminProfile,
} from '../controllers/adminAuthController.js';
import adminProtect from '../middleware/adminProtect.js';

const router = express.Router();

router.post('/login', adminLogin);
router.get('/me', adminProtect, getAdminProfile);

export default router;
