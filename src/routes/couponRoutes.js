const express = require('express');
const router = express.Router();
const couponController = require('../controllers/couponController');
const auth = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');

// User route
router.post('/apply', auth, couponController.applyCoupon);

// Admin routes
router.get('/', auth, isAdmin, couponController.getAllCoupons);
router.post('/', auth, isAdmin, couponController.createCoupon);
router.put('/:id', auth, isAdmin, couponController.updateCoupon);
router.put('/:id/toggle', auth, isAdmin, couponController.toggleCoupon);
router.delete('/:id', auth, isAdmin, couponController.deleteCoupon);

module.exports = router;
