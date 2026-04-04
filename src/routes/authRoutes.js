const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const auth = require('../middleware/auth');

// Public routes
router.post('/register', authController.register);
router.post('/admin/register', authController.adminRegister);
router.post('/login', authController.login);

// Protected routes
router.get('/me', auth, authController.getMe);
router.put('/me', auth, authController.updateProfile);
router.put('/me/password', auth, authController.changePassword);
router.post('/me/addresses', auth, authController.addAddress);
router.put('/me/addresses/:id', auth, authController.updateAddress);
router.delete('/me/addresses/:id', auth, authController.deleteAddress);
router.delete('/me', auth, authController.deleteAccount);

module.exports = router;
