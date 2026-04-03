const express = require('express');
const router = express.Router();
const categoryController = require('../controllers/categoryController');
const auth = require('../middleware/auth');
const isAdmin = require('../middleware/isAdmin');
const { uploadSingle } = require('../middleware/upload');

// Public routes
router.get('/', categoryController.getCategories);

// Admin routes — /all must be BEFORE /:id to avoid conflict
router.get('/all', auth, isAdmin, categoryController.getAllCategories);
router.post('/', auth, isAdmin, uploadSingle, categoryController.createCategory);

// /:id routes LAST
router.get('/:id', categoryController.getCategoryById);
router.put('/:id', auth, isAdmin, uploadSingle, categoryController.updateCategory);
router.delete('/:id', auth, isAdmin, categoryController.deleteCategory);

module.exports = router;
