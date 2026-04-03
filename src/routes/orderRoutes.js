const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const auth = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');

// User routes
router.post('/', auth, orderController.placeOrder);
router.get('/my', auth, orderController.getMyOrders);
router.get('/my/:id', auth, orderController.getMyOrderById);
router.put('/:id/cancel', auth, orderController.cancelOrder);

// Admin routes — named routes BEFORE /:id
router.get('/reports/payments', auth, isAdmin, orderController.getPaymentReport);
router.get('/', auth, isAdmin, orderController.getAllOrders);
router.get('/:id', auth, isAdmin, orderController.getOrderById);
router.put('/:id/status', auth, isAdmin, orderController.updateOrderStatus);
router.put('/:id/payment', auth, isAdmin, orderController.recordPayment);

module.exports = router;
