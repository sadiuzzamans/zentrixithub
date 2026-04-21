import express from 'express';
import {
  approvePaymentRequest,
  getAllOrders,
  getMyOrders,
  getOrderByOrderNumber,
  getSingleOrder,
  rejectPaymentRequest,
  submitPaymentRequest,
  updateOrderStatus,
} from '../controllers/orderController.js';
import adminProtect from '../middleware/adminProtect.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/', submitPaymentRequest);
router.post('/submit-payment', submitPaymentRequest);
router.get('/my-orders', protect, getMyOrders);

router.get('/', adminProtect, getAllOrders);
router.get('/order-number/:orderNumber', adminProtect, getOrderByOrderNumber);
router.get('/:id', adminProtect, getSingleOrder);
router.put('/:id/approve', adminProtect, approvePaymentRequest);
router.put('/:id/reject', adminProtect, rejectPaymentRequest);
router.put('/:id/status', adminProtect, updateOrderStatus);

export default router;
