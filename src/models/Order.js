const mongoose = require('mongoose');

const orderSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Please provide a user'],
    },
    orderNumber: {
      type: String,
      unique: true,
      required: true,
      // Generated as ORD-YYYYMMDD-XXXX format
    },
    items: [
      {
        product: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'Product',
        },
        variantId: {
          type: mongoose.Schema.Types.ObjectId,
          default: null,
        },
        variantLabel: {
          type: String,
          default: '',
        },
        name: {
          type: String,
          required: true, // Snapshot at time of order
        },
        imageUrl: String, // Snapshot
        price: {
          type: Number,
          required: true, // Snapshot
        },
        quantity: {
          type: Number,
          required: true,
          min: 1,
        },
        subtotal: {
          type: Number,
          required: true,
        },
      },
    ],
    deliveryAddress: {
      street: String,
      city: String,
      state: String,
      pincode: String,
      phone: String,
    },
    // Coupon
    couponCode: { type: String, default: null },
    couponDiscount: { type: Number, default: 0 },

    paymentMethod: {
      type: String,
      default: 'COD',
      enum: ['COD', 'MANUAL'],
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'partial'],
      default: 'pending',
    },
    orderStatus: {
      type: String,
      enum: ['placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'],
      default: 'placed',
    },
    itemsTotal: {
      type: Number,
      required: true,
    },
    deliveryCharge: {
      type: Number,
      default: 0,
    },
    grandTotal: {
      type: Number,
      required: true,
    },

    // Manual Payment Tracking
    manualPayments: [
      {
        amount: { type: Number, required: true },
        method: { type: String, default: 'Cash' }, // Cash, UPI, Bank Transfer, etc.
        reference: { type: String, default: '' },   // UPI ref / receipt no.
        note: { type: String, default: '' },
        collectedBy: { type: String, default: '' },
        paidAt: { type: Date, default: Date.now },
      },
    ],
    totalPaid: { type: Number, default: 0 },
    balanceDue: { type: Number, default: 0 },
    statusHistory: [
      {
        status: String,
        updatedAt: {
          type: Date,
          default: Date.now,
        },
        note: String,
      },
    ],
  },
  {
    timestamps: true,
  }
);

// Index for faster queries
orderSchema.index({ user: 1 });
orderSchema.index({ orderStatus: 1 });

// Middleware to generate orderNumber before validation (Mongoose 6+ runs validation before pre-save)
orderSchema.pre('validate', async function (next) {
  if (this.orderNumber) return next();   // already set (update path)

  try {
    if (!this.orderNumber) {
      const date = new Date();
      const dateStr = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;

      // Get count of orders created today
      const todayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
      const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

      const count = await mongoose.model('Order').countDocuments({
        createdAt: { $gte: todayStart, $lt: todayEnd },
      });

      this.orderNumber = `ORD-${dateStr}-${String(count + 1).padStart(4, '0')}`;
    }

    next();
  } catch (error) {
    next(error);
  }
});

// Seed statusHistory on first save
orderSchema.pre('save', function (next) {
  if (this.isNew && (!this.statusHistory || this.statusHistory.length === 0)) {
    this.statusHistory = [{
      status: this.orderStatus,
      updatedAt: new Date(),
      note: 'Order placed',
    }];
  }
  next();
});

module.exports = mongoose.model('Order', orderSchema);
