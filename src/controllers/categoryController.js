const Category = require('../models/Category');
const cloudinary = require('../config/cloudinary');

const deleteCloudinaryImage = async (publicId) => {
  if (!publicId) return;
  try { await cloudinary.uploader.destroy(publicId); } catch (_) {}
};

// @route GET /api/categories
exports.getCategories = async (req, res) => {
  try {
    const categories = await Category.find({ isActive: true }).sort({ name: 1 });
    res.status(200).json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route GET /api/categories/all
exports.getAllCategories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ name: 1 });
    res.status(200).json({ success: true, categories });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route GET /api/categories/:id
exports.getCategoryById = async (req, res) => {
  try {
    const category = await Category.findById(req.params.id);
    if (!category) return res.status(404).json({ message: 'Category not found' });
    res.status(200).json({ success: true, category });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route POST /api/categories
exports.createCategory = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name || !req.file) {
      return res.status(400).json({ message: 'Please provide name and image' });
    }

    const category = await Category.create({
      name,
      imageUrl: req.file.path,        // Cloudinary secure URL
      imagePublicId: req.file.filename, // Cloudinary public_id
    });

    res.status(201).json({ message: 'Category created successfully', category });
  } catch (error) {
    if (req.file) await deleteCloudinaryImage(req.file.filename);
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/categories/:id
exports.updateCategory = async (req, res) => {
  try {
    const { name } = req.body;
    let updateData = {};
    if (name) updateData.name = name;

    if (req.file) {
      const existing = await Category.findById(req.params.id);
      if (existing) await deleteCloudinaryImage(existing.imagePublicId);

      updateData.imageUrl = req.file.path;
      updateData.imagePublicId = req.file.filename;
    }

    const category = await Category.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true });

    if (!category) {
      if (req.file) await deleteCloudinaryImage(req.file.filename);
      return res.status(404).json({ message: 'Category not found' });
    }

    res.status(200).json({ message: 'Category updated successfully', category });
  } catch (error) {
    if (req.file) await deleteCloudinaryImage(req.file.filename);
    res.status(500).json({ message: error.message });
  }
};

// @route DELETE /api/categories/:id
exports.deleteCategory = async (req, res) => {
  try {
    const category = await Category.findByIdAndDelete(req.params.id);
    if (!category) return res.status(404).json({ message: 'Category not found' });

    await deleteCloudinaryImage(category.imagePublicId);
    res.status(200).json({ message: 'Category deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
