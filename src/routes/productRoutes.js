const express = require('express');
const router = express.Router();
const productController = require('../controllers/productController');
const auth = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');
const { uploadMultiple } = require('../middleware/upload');

// Public routes
router.get('/', productController.getProducts);
router.get('/:id', productController.getProductById);

// Admin routes
router.post('/', auth, isAdmin, uploadMultiple, productController.createProduct);
router.put('/:id', auth, isAdmin, uploadMultiple, productController.updateProduct);
router.put('/:id/stock', auth, isAdmin, productController.updateProductStock);
router.put('/:id/featured', auth, isAdmin, productController.toggleFeatured);
router.delete('/:id', auth, isAdmin, productController.deleteProduct);

module.exports = router;
