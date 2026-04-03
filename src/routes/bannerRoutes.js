const express = require('express');
const router = express.Router();
const bannerController = require('../controllers/bannerController');
const auth = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');
const { uploadSingle } = require('../middleware/upload');

// Public routes
router.get('/', bannerController.getBanners);

// Admin routes
router.get('/all', auth, isAdmin, bannerController.getAllBanners);
router.post('/', auth, isAdmin, uploadSingle, bannerController.createBanner);
router.put('/:id/toggle', auth, isAdmin, bannerController.toggleBanner);
router.put('/:id/order', auth, isAdmin, bannerController.updateBannerOrder);
router.delete('/:id', auth, isAdmin, bannerController.deleteBanner);

module.exports = router;
