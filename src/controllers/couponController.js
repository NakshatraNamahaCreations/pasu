const Coupon = require('../models/Coupon');

// @route GET /api/coupons (admin)
exports.getAllCoupons = async (req, res) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, coupons });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route POST /api/coupons (admin)
exports.createCoupon = async (req, res) => {
  try {
    const { code, description, discountType, discountValue, minOrderAmount, maxDiscount, usageLimit, validFrom, validUntil } = req.body;

    if (!code || !discountValue || !validUntil) {
      return res.status(400).json({ message: 'Please provide code, discount value, and expiry date' });
    }

    const coupon = await Coupon.create({
      code: code.toUpperCase().trim(),
      description,
      discountType: discountType || 'percentage',
      discountValue,
      minOrderAmount: minOrderAmount || 0,
      maxDiscount: maxDiscount || null,
      usageLimit: usageLimit || null,
      validFrom: validFrom || new Date(),
      validUntil,
    });

    res.status(201).json({ message: 'Coupon created successfully', coupon });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/coupons/:id (admin)
exports.updateCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!coupon) return res.status(404).json({ message: 'Coupon not found' });
    res.status(200).json({ message: 'Coupon updated', coupon });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/coupons/:id/toggle (admin)
exports.toggleCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) return res.status(404).json({ message: 'Coupon not found' });
    coupon.isActive = !coupon.isActive;
    await coupon.save();
    res.status(200).json({ message: 'Coupon toggled', coupon });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route DELETE /api/coupons/:id (admin)
exports.deleteCoupon = async (req, res) => {
  try {
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!coupon) return res.status(404).json({ message: 'Coupon not found' });
    res.status(200).json({ message: 'Coupon deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route POST /api/coupons/apply (user — validate & calculate discount)
exports.applyCoupon = async (req, res) => {
  try {
    const { code, cartTotal } = req.body;

    if (!code || cartTotal === undefined) {
      return res.status(400).json({ message: 'Please provide coupon code and cart total' });
    }

    const coupon = await Coupon.findOne({ code: code.toUpperCase().trim() });

    if (!coupon) return res.status(404).json({ message: 'Invalid coupon code' });
    if (!coupon.isActive) return res.status(400).json({ message: 'This coupon is no longer active' });

    const now = new Date();
    if (now < new Date(coupon.validFrom)) return res.status(400).json({ message: 'Coupon is not yet valid' });
    if (now > new Date(coupon.validUntil)) return res.status(400).json({ message: 'Coupon has expired' });

    if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
      return res.status(400).json({ message: 'Coupon usage limit reached' });
    }

    if (cartTotal < coupon.minOrderAmount) {
      return res.status(400).json({ message: `Minimum order amount is Rs.${coupon.minOrderAmount}` });
    }

    // Calculate discount
    let discount = 0;
    if (coupon.discountType === 'percentage') {
      discount = Math.round((cartTotal * coupon.discountValue) / 100);
      if (coupon.maxDiscount && discount > coupon.maxDiscount) {
        discount = coupon.maxDiscount;
      }
    } else {
      discount = coupon.discountValue;
    }

    // Don't let discount exceed cart total
    if (discount > cartTotal) discount = cartTotal;

    const finalAmount = cartTotal - discount;

    res.status(200).json({
      success: true,
      couponCode: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      discount,
      finalAmount,
      message: `Coupon applied! You save Rs.${discount}`,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
