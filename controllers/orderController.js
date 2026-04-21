import Order from '../models/Order.js';
import {
  sendAdminPaymentRequestEmail,
  sendApprovedPaymentEmail,
  sendPendingPaymentUserEmail,
  sendRejectedPaymentEmail,
} from '../utils/sendOrderEmails.js';
import { generateInvoiceVerificationHash } from '../utils/generateInvoicePdf.js';

const validateEmail = email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validatePhone = phone => !phone || /^[0-9+\-\s()]{7,20}$/.test(phone);
const validateTransactionId = transactionId => !!transactionId && String(transactionId).trim().length >= 5;
const normalizeString = value => (value ? String(value).trim() : '');
const toNumber = value => {
  const num = Number(value);
  return Number.isFinite(num) ? num : NaN;
};
const pickFirstFilled = (...values) => values.find(v => !(v == null || (typeof v === 'string' && !v.trim()))) || '';
const normalizePackageName = value => {
  if (!value) return '';
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (typeof value === 'object') return normalizeString(value?.en) || normalizeString(value?.bn) || normalizeString(value?.name) || '';
  return '';
};
const normalizeFeatures = value => {
  if (!value) return [];
  if (Array.isArray(value)) return value.map(item => String(item).trim()).filter(Boolean);
  if (typeof value === 'object') {
    const localized = value?.en || value?.bn || [];
    if (Array.isArray(localized)) return localized.map(item => String(item).trim()).filter(Boolean);
  }
  return [];
};

export const submitPaymentRequest = async (req, res, next) => {
  try {
    const rawCustomerName = pickFirstFilled(req.body.customerName, req.body.fullName, req.body.name);
    const rawCustomerEmail = pickFirstFilled(req.body.customerEmail, req.body.email);
    const rawCustomerPhone = pickFirstFilled(req.body.customerPhone, req.body.phone);
    const rawCustomerCountry = pickFirstFilled(req.body.customerCountry, req.body.country);
    const rawPackageId = pickFirstFilled(req.body.packageId, req.body.id);
    const rawPackageName = pickFirstFilled(req.body.packageName, req.body.package?.name, req.body.selectedPackage?.name);
    const rawPackageCategory = pickFirstFilled(req.body.packageCategory, req.body.category);
    const rawPackageDeliveryDays = pickFirstFilled(req.body.packageDeliveryDays, req.body.deliveryDays, req.body.packageDurationDays);
    const rawPackageFeatures = pickFirstFilled(req.body.packageFeatures, req.body.features);
    const rawAmount = pickFirstFilled(req.body.amount, req.body.convertedPrice, req.body.priceBdt, req.body.priceUsd);
    const rawCurrency = pickFirstFilled(req.body.currency, req.body.currencyCode, 'BDT');
    const rawPaymentMethod = pickFirstFilled(req.body.paymentMethod);
    const rawTransactionId = pickFirstFilled(req.body.transactionId);
    const rawSenderNumber = pickFirstFilled(req.body.senderNumber, req.body.phone, req.body.customerPhone);
    const rawClientNote = pickFirstFilled(req.body.clientNote, req.body.projectDetails, req.body.note);

    const cleanCustomerName = normalizeString(rawCustomerName);
    const cleanCustomerEmail = normalizeString(rawCustomerEmail).toLowerCase();
    const cleanCustomerPhone = normalizeString(rawCustomerPhone);
    const cleanCustomerCountry = normalizeString(rawCustomerCountry);
    const cleanPackageId = normalizeString(rawPackageId);
    const cleanPackageName = normalizePackageName(rawPackageName);
    const cleanPackageCategory = normalizeString(rawPackageCategory);
    const cleanPaymentMethod = normalizeString(rawPaymentMethod).toLowerCase();
    const cleanTransactionId = normalizeString(rawTransactionId);
    const cleanSenderNumber = normalizeString(rawSenderNumber);
    const cleanClientNote = normalizeString(rawClientNote);
    const cleanCurrency = normalizeString(rawCurrency || 'BDT').toUpperCase();
    const numericAmount = toNumber(rawAmount);
    const numericDeliveryDays = Number(rawPackageDeliveryDays) || 0;

    if (!cleanCustomerName || !cleanCustomerEmail || !cleanPackageName || !cleanPaymentMethod || !cleanTransactionId) {
      return res.status(400).json({ success: false, message: 'Customer name, email, package name, payment method, and transaction ID are required' });
    }
    if (!validateEmail(cleanCustomerEmail)) return res.status(400).json({ success: false, message: 'Invalid customer email address' });
    if (!validatePhone(cleanCustomerPhone)) return res.status(400).json({ success: false, message: 'Invalid customer phone number' });
    if (!validateTransactionId(cleanTransactionId)) return res.status(400).json({ success: false, message: 'Transaction ID must be at least 5 characters long' });
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) return res.status(400).json({ success: false, message: 'A valid payment amount is required' });

    const order = await Order.create({
      orderNumber: Order.generateOrderNumber(),
      customerName: cleanCustomerName,
      customerEmail: cleanCustomerEmail,
      customerPhone: cleanCustomerPhone,
      customerCountry: cleanCustomerCountry,
      packageId: cleanPackageId,
      packageName: cleanPackageName,
      packageCategory: cleanPackageCategory,
      packageDeliveryDays: numericDeliveryDays,
      packageFeatures: normalizeFeatures(rawPackageFeatures),
      amount: numericAmount,
      currency: cleanCurrency || 'BDT',
      paymentMethod: cleanPaymentMethod,
      transactionId: cleanTransactionId,
      senderNumber: cleanSenderNumber,
      paymentStatus: 'pending',
      orderStatus: 'pending',
      clientNote: cleanClientNote,
      ipAddress: req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || '',
      userAgent: req.headers['user-agent'] || '',
    });

    try { await sendPendingPaymentUserEmail(order); } catch (e) { console.error('Pending user email failed:', e.message); }
    try { await sendAdminPaymentRequestEmail(order); order.isAdminNotified = true; await order.save(); } catch (e) { console.error('Admin notification email failed:', e.message); }

    return res.status(201).json({ success: true, message: 'Payment request submitted successfully. Verification is currently pending.', data: order.toPublicJSON() });
  } catch (error) { next(error); }
};

export const approvePaymentRequest = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) { res.status(404); throw new Error('Order not found'); }

    order.paymentStatus = 'paid';
    order.orderStatus = 'confirmed';
    order.paidAt = new Date();
    order.rejectedAt = null;
    order.rejectionReason = '';
    order.approvedBy = normalizeString(req.body.approvedBy) || 'Admin';
    order.adminNote = normalizeString(req.body.adminNote);
    if (!order.invoiceNumber) order.invoiceNumber = Order.generateInvoiceNumber();
    order.invoiceVerificationHash = generateInvoiceVerificationHash({
      orderNumber: order.orderNumber, invoiceNumber: order.invoiceNumber, customerEmail: order.customerEmail,
      transactionId: order.transactionId, amount: order.amount, currency: order.currency, paymentMethod: order.paymentMethod,
      paidAt: order.paidAt, createdAt: order.createdAt,
    });
    await order.save();

    try { await sendApprovedPaymentEmail(order); order.isInvoiceSent = true; await order.save(); } catch (e) { console.error('Approved payment email failed:', e.message); }

    res.status(200).json({ success: true, message: 'Payment approved successfully and invoice email processed.', data: order.toPublicJSON() });
  } catch (error) { next(error); }
};

export const rejectPaymentRequest = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) { res.status(404); throw new Error('Order not found'); }

    order.paymentStatus = 'rejected';
    order.orderStatus = 'cancelled';
    order.rejectedAt = new Date();
    order.rejectedBy = normalizeString(req.body.rejectedBy) || 'Admin';
    order.rejectionReason = normalizeString(req.body.rejectionReason) || 'Transaction details could not be verified';
    order.adminNote = normalizeString(req.body.adminNote);
    await order.save();

    try { await sendRejectedPaymentEmail(order); } catch (e) { console.error('Rejected payment email failed:', e.message); }
    res.status(200).json({ success: true, message: 'Payment request rejected successfully.', data: order.toPublicJSON() });
  } catch (error) { next(error); }
};

export const updateOrderStatus = async (req, res, next) => {
  try {
    const { paymentStatus, orderStatus, adminNote } = req.body;
    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ success: false, message: 'Order not found.' });

    const validPayment = ['pending', 'paid', 'rejected'];
    const validOrder = ['pending', 'confirmed', 'processing', 'completed', 'cancelled'];

    if (paymentStatus && validPayment.includes(String(paymentStatus).toLowerCase())) {
      order.paymentStatus = String(paymentStatus).toLowerCase();
      if (order.paymentStatus === 'paid' && !order.paidAt) order.paidAt = new Date();
      if (order.paymentStatus === 'rejected') order.rejectedAt = new Date();
    }
    if (orderStatus && validOrder.includes(String(orderStatus).toLowerCase())) {
      order.orderStatus = String(orderStatus).toLowerCase();
    }
    if (typeof adminNote === 'string') order.adminNote = adminNote.trim();

    if (order.paymentStatus === 'paid' && !order.invoiceNumber) {
      order.invoiceNumber = Order.generateInvoiceNumber();
    }

    await order.save();
    return res.status(200).json({ success: true, message: 'Order status updated successfully.', data: order.toPublicJSON() });
  } catch (error) { next(error); }
};

export const getMyOrders = async (req, res, next) => {
  try {
    const customerEmail = String(req.user?.email || '').trim().toLowerCase();
    if (!customerEmail) return res.status(400).json({ success: false, message: 'Logged in user email not found' });
    const orders = await Order.find({ customerEmail }).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: orders.length, data: orders.map(order => order.toPublicJSON()) });
  } catch (error) { next(error); }
};

export const getAllOrders = async (req, res, next) => {
  try {
    const query = {};
    if (req.query.paymentStatus) query.paymentStatus = String(req.query.paymentStatus).toLowerCase().trim();
    if (req.query.orderStatus) query.orderStatus = String(req.query.orderStatus).toLowerCase().trim();
    if (req.query.paymentMethod) query.paymentMethod = String(req.query.paymentMethod).toLowerCase().trim();
    if (req.query.search) {
      const keyword = String(req.query.search).trim();
      query.$or = [
        { orderNumber: { $regex: keyword, $options: 'i' } },
        { invoiceNumber: { $regex: keyword, $options: 'i' } },
        { customerName: { $regex: keyword, $options: 'i' } },
        { customerEmail: { $regex: keyword, $options: 'i' } },
        { packageName: { $regex: keyword, $options: 'i' } },
        { transactionId: { $regex: keyword, $options: 'i' } },
      ];
    }

    const orders = await Order.find(query).sort({ createdAt: -1 });
    res.status(200).json({ success: true, count: orders.length, data: orders.map(order => order.toPublicJSON()) });
  } catch (error) { next(error); }
};

export const getSingleOrder = async (req, res, next) => {
  try {
    const order = await Order.findById(req.params.id);
    if (!order) { res.status(404); throw new Error('Order not found'); }
    res.status(200).json({ success: true, data: order });
  } catch (error) { next(error); }
};

export const getOrderByOrderNumber = async (req, res, next) => {
  try {
    const order = await Order.findOne({ orderNumber: req.params.orderNumber });
    if (!order) { res.status(404); throw new Error('Order not found'); }
    res.status(200).json({ success: true, data: order.toPublicJSON() });
  } catch (error) { next(error); }
};
