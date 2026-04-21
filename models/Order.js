import mongoose from 'mongoose';

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: [true, 'Order number is required'],
      unique: true,
      trim: true,
      index: true,
    },

    invoiceNumber: {
      type: String,
      default: '',
      trim: true,
      index: true,
    },

    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
      maxlength: [120, 'Customer name cannot exceed 120 characters'],
    },

    customerEmail: {
      type: String,
      required: [true, 'Customer email is required'],
      lowercase: true,
      trim: true,
      index: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email'],
    },

    customerPhone: {
      type: String,
      default: '',
      trim: true,
      maxlength: [30, 'Phone number cannot exceed 30 characters'],
    },

    customerCountry: {
      type: String,
      default: '',
      trim: true,
      maxlength: [80, 'Country name cannot exceed 80 characters'],
    },

    packageId: {
      type: String,
      default: '',
      trim: true,
    },

    packageName: {
      type: String,
      required: [true, 'Package name is required'],
      trim: true,
      maxlength: [150, 'Package name cannot exceed 150 characters'],
    },

    packageCategory: {
      type: String,
      default: '',
      trim: true,
      maxlength: [100, 'Package category cannot exceed 100 characters'],
    },

    packageDeliveryDays: {
      type: Number,
      default: 0,
      min: [0, 'Delivery days cannot be negative'],
    },

    packageFeatures: {
      type: [String],
      default: [],
    },

    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0, 'Amount cannot be negative'],
    },

    currency: {
      type: String,
      default: 'BDT',
      uppercase: true,
      trim: true,
      maxlength: [10, 'Currency code cannot exceed 10 characters'],
    },

    paymentMethod: {
      type: String,
      required: [true, 'Payment method is required'],
      enum: {
        values: ['bkash', 'nagad', 'rocket', 'bank', 'manual', 'other'],
        message: 'Invalid payment method',
      },
      lowercase: true,
      trim: true,
    },

    transactionId: {
      type: String,
      required: [true, 'Transaction ID is required'],
      trim: true,
      maxlength: [120, 'Transaction ID cannot exceed 120 characters'],
      index: true,
    },

    senderNumber: {
      type: String,
      default: '',
      trim: true,
      maxlength: [30, 'Sender number cannot exceed 30 characters'],
    },

    paymentStatus: {
      type: String,
      enum: {
        values: ['pending', 'paid', 'rejected'],
        message: 'Invalid payment status',
      },
      default: 'pending',
      lowercase: true,
      trim: true,
      index: true,
    },

    orderStatus: {
      type: String,
      enum: {
        values: [
          'pending',
          'confirmed',
          'processing',
          'completed',
          'cancelled',
        ],
        message: 'Invalid order status',
      },
      default: 'pending',
      lowercase: true,
      trim: true,
      index: true,
    },

    isInvoiceSent: {
      type: Boolean,
      default: false,
    },

    isAdminNotified: {
      type: Boolean,
      default: false,
    },

    paidAt: {
      type: Date,
      default: null,
    },

    rejectedAt: {
      type: Date,
      default: null,
    },

    approvedBy: {
      type: String,
      default: '',
      trim: true,
    },

    rejectedBy: {
      type: String,
      default: '',
      trim: true,
    },

    rejectionReason: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'Rejection reason cannot exceed 500 characters'],
    },

    clientNote: {
      type: String,
      default: '',
      trim: true,
      maxlength: [2000, 'Client note cannot exceed 2000 characters'],
    },

    adminNote: {
      type: String,
      default: '',
      trim: true,
      maxlength: [2000, 'Admin note cannot exceed 2000 characters'],
    },

    invoiceVerificationHash: {
      type: String,
      default: '',
      trim: true,
    },

    ipAddress: {
      type: String,
      default: '',
      trim: true,
    },

    userAgent: {
      type: String,
      default: '',
      trim: true,
      maxlength: [500, 'User agent cannot exceed 500 characters'],
    },
  },
  {
    timestamps: true,
  },
);

// Prevent duplicate transaction id for same method if needed
orderSchema.index(
  { paymentMethod: 1, transactionId: 1 },
  { unique: false, background: true },
);

// Virtual for formatted amount
orderSchema.virtual('formattedAmount').get(function () {
  return `${this.amount} ${this.currency}`;
});

// Static helper to generate order number
orderSchema.statics.generateOrderNumber = function () {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  const random = Math.floor(1000 + Math.random() * 9000);

  return `ORD-${year}${month}${day}-${random}`;
};

// Static helper to generate invoice number
orderSchema.statics.generateInvoiceNumber = function () {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');

  const random = Math.floor(1000 + Math.random() * 9000);

  return `INV-${year}${month}${day}-${random}`;
};

// Instance helper
orderSchema.methods.toPublicJSON = function () {
  return {
    _id: this._id,
    orderNumber: this.orderNumber,
    invoiceNumber: this.invoiceNumber,
    customerName: this.customerName,
    customerEmail: this.customerEmail,
    customerPhone: this.customerPhone,
    packageName: this.packageName,
    packageCategory: this.packageCategory,
    amount: this.amount,
    currency: this.currency,
    paymentMethod: this.paymentMethod,
    transactionId: this.transactionId,
    paymentStatus: this.paymentStatus,
    orderStatus: this.orderStatus,
    isInvoiceSent: this.isInvoiceSent,
    paidAt: this.paidAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Order = mongoose.model('Order', orderSchema);

export default Order;
