const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');

// @route POST /api/orders
exports.placeOrder = async (req, res) => {
  try {
    const { items, deliveryAddress, couponCode } = req.body;

    if (!items || items.length === 0 || !deliveryAddress) {
      return res.status(400).json({ message: 'Please provide items and delivery address' });
    }

    let itemsTotal = 0;
    const processedItems = [];

    for (const item of items) {
      const product = await Product.findById(item.productId);
      if (!product) return res.status(404).json({ message: `Product ${item.productId} not found` });

      let price = product.price;
      let variantId = null;
      let variantLabel = '';

      if (product.productType === 'variant' && item.variantId) {
        // Variant product: use variant's price and stock
        const variant = product.variants.id(item.variantId);
        if (!variant) return res.status(404).json({ message: `Variant not found for ${product.name}` });
        if (variant.stock < item.quantity) {
          return res.status(400).json({ message: `Not enough stock for ${product.name} (${variant.label})` });
        }
        price = variant.price;
        variantId = variant._id;
        variantLabel = variant.label;
        variant.stock -= item.quantity;
      } else {
        // Single product
        if (product.stock < item.quantity) {
          return res.status(400).json({ message: `Not enough stock for ${product.name}` });
        }
        product.stock -= item.quantity;
      }

      const subtotal = price * item.quantity;
      itemsTotal += subtotal;

      processedItems.push({
        product: product._id,
        variantId: variantId || null,
        variantLabel: variantLabel || '',
        name: variantLabel ? `${product.name} (${variantLabel})` : product.name,
        imageUrl: product.images[0]?.url || '',
        price,
        quantity: item.quantity,
        subtotal,
      });

      await product.save();
    }

    // Apply coupon if provided
    let couponDiscount = 0;
    let appliedCouponCode = null;

    if (couponCode) {
      const coupon = await Coupon.findOne({ code: couponCode.toUpperCase().trim(), isActive: true });
      if (coupon) {
        const now = new Date();
        if (now >= new Date(coupon.validFrom) && now <= new Date(coupon.validUntil)) {
          if (coupon.usageLimit === null || coupon.usedCount < coupon.usageLimit) {
            if (itemsTotal >= coupon.minOrderAmount) {
              if (coupon.discountType === 'percentage') {
                couponDiscount = Math.round((itemsTotal * coupon.discountValue) / 100);
                if (coupon.maxDiscount && couponDiscount > coupon.maxDiscount) {
                  couponDiscount = coupon.maxDiscount;
                }
              } else {
                couponDiscount = coupon.discountValue;
              }
              if (couponDiscount > itemsTotal) couponDiscount = itemsTotal;

              appliedCouponCode = coupon.code;
              coupon.usedCount += 1;
              await coupon.save();
            }
          }
        }
      }
    }

    const grandTotal = itemsTotal - couponDiscount;

    const order = await Order.create({
      user: req.user._id,
      items: processedItems,
      deliveryAddress,
      itemsTotal,
      couponCode: appliedCouponCode,
      couponDiscount,
      deliveryCharge: 0,
      grandTotal,
      paymentMethod: 'COD',
      orderStatus: 'placed',
      balanceDue: grandTotal,
    });

    const populatedOrder = await order.populate('user', 'name email phone');
    res.status(201).json({ message: 'Order placed successfully', order: populatedOrder });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route GET /api/orders/my
exports.getMyOrders = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;
    const total = await Order.countDocuments({ user: req.user._id });
    const orders = await Order.find({ user: req.user._id })
      .populate('items.product', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    res.status(200).json({ success: true, orders, pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) } });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route GET /api/orders/my/:id
exports.getMyOrderById = async (req, res) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id }).populate('items.product');
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.status(200).json({ success: true, order });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route GET /api/orders (admin)
exports.getAllOrders = async (req, res) => {
  try {
    const { status, paymentStatus, page = 1, limit = 20 } = req.query;
    let query = {};
    if (status) query.orderStatus = status;
    if (paymentStatus) query.paymentStatus = paymentStatus;

    const skip = (page - 1) * limit;
    const total = await Order.countDocuments(query);
    const orders = await Order.find(query)
      .populate('user', 'name email phone')
      .populate('items.product', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    res.status(200).json({ success: true, orders, pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) } });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route GET /api/orders/:id (admin)
exports.getOrderById = async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('user', 'name email phone')
      .populate('items.product');
    if (!order) return res.status(404).json({ message: 'Order not found' });
    res.status(200).json({ success: true, order });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/orders/:id/status (admin)
exports.updateOrderStatus = async (req, res) => {
  try {
    const { status, note } = req.body;
    if (!status) return res.status(400).json({ message: 'Please provide status' });

    const validStatuses = ['placed', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled'];
    if (!validStatuses.includes(status)) return res.status(400).json({ message: 'Invalid status' });

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    // If delivered, auto-mark paid for COD
    if (status === 'delivered' && order.paymentMethod === 'COD' && order.paymentStatus === 'pending') {
      order.paymentStatus = 'paid';
      order.totalPaid = order.grandTotal;
      order.balanceDue = 0;
    }

    if (status === 'cancelled' && order.orderStatus !== 'cancelled') {
      for (const item of order.items) {
        const product = await Product.findById(item.product);
        if (product) {
          if (item.variantId) {
            const variant = product.variants.id(item.variantId);
            if (variant) variant.stock += item.quantity;
          } else {
            product.stock += item.quantity;
          }
          await product.save();
        }
      }
    }

    order.statusHistory.push({ status, updatedAt: new Date(), note: note || '' });
    order.orderStatus = status;
    await order.save();

    const updatedOrder = await order.populate('user', 'name email phone');
    res.status(200).json({ message: 'Order status updated', order: updatedOrder });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/orders/:id/payment (admin — record manual payment)
exports.recordPayment = async (req, res) => {
  try {
    const { amount, method, reference, note, collectedBy } = req.body;
    if (!amount || amount <= 0) return res.status(400).json({ message: 'Please provide a valid amount' });

    const order = await Order.findById(req.params.id);
    if (!order) return res.status(404).json({ message: 'Order not found' });

    order.manualPayments.push({
      amount: parseFloat(amount),
      method: method || 'Cash',
      reference: reference || '',
      note: note || '',
      collectedBy: collectedBy || '',
      paidAt: new Date(),
    });

    order.totalPaid = order.manualPayments.reduce((sum, p) => sum + p.amount, 0);
    order.balanceDue = order.grandTotal - order.totalPaid;

    if (order.totalPaid >= order.grandTotal) {
      order.paymentStatus = 'paid';
      order.balanceDue = 0;
    } else if (order.totalPaid > 0) {
      order.paymentStatus = 'partial';
    }

    await order.save();
    const updatedOrder = await order.populate('user', 'name email phone');
    res.status(200).json({ message: 'Payment recorded', order: updatedOrder });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route GET /api/orders/reports/payments (admin — payment report)
exports.getPaymentReport = async (req, res) => {
  try {
    const orders = await Order.find({ orderStatus: { $ne: 'cancelled' } })
      .populate('user', 'name email phone')
      .sort({ createdAt: -1 });

    const totalRevenue = orders.reduce((s, o) => s + o.grandTotal, 0);
    const totalCollected = orders.reduce((s, o) => s + (o.totalPaid || 0), 0);
    const totalPending = totalRevenue - totalCollected;
    const paidOrders = orders.filter((o) => o.paymentStatus === 'paid').length;
    const pendingOrders = orders.filter((o) => o.paymentStatus === 'pending').length;
    const partialOrders = orders.filter((o) => o.paymentStatus === 'partial').length;
    const totalCouponDiscount = orders.reduce((s, o) => s + (o.couponDiscount || 0), 0);

    res.status(200).json({
      success: true,
      report: {
        totalRevenue, totalCollected, totalPending,
        paidOrders, pendingOrders, partialOrders,
        totalCouponDiscount,
        totalOrders: orders.length,
      },
      orders,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/orders/:id/cancel (user)
exports.cancelOrder = async (req, res) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.orderStatus !== 'placed') return res.status(400).json({ message: 'Can only cancel placed orders' });

    for (const item of order.items) {
      const product = await Product.findById(item.product);
      if (product) {
        if (item.variantId) {
          const variant = product.variants.id(item.variantId);
          if (variant) variant.stock += item.quantity;
        } else {
          product.stock += item.quantity;
        }
        await product.save();
      }
    }

    order.orderStatus = 'cancelled';
    order.statusHistory.push({ status: 'cancelled', updatedAt: new Date(), note: 'User cancelled' });
    await order.save();

    res.status(200).json({ message: 'Order cancelled', order });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
