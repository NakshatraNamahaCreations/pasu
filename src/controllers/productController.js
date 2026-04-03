const Product = require('../models/Product');
const fs = require('fs');
const path = require('path');

const getBaseUrl = () => `http://localhost:${process.env.PORT || 5000}`;
const getImageUrl = (filename) => `${getBaseUrl()}/uploads/${filename}`;

const deleteFile = (imageUrl) => {
  if (!imageUrl) return;
  imageUrl = imageUrl.replace(/^https?:\/\/[^/]+/, '');
  const filePath = path.join(__dirname, '../../', imageUrl);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
};

// @route GET /api/products
exports.getProducts = async (req, res) => {
  try {
    const { category, featured, search, page = 1, limit = 20, sort } = req.query;

    let query = { isActive: true };
    if (category) query.category = category;
    if (featured === 'true') query.isFeatured = true;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { tags: { $regex: search, $options: 'i' } },
      ];
    }

    let sortOption = {};
    if (sort === 'price_asc') sortOption = { price: 1 };
    else if (sort === 'price_desc') sortOption = { price: -1 };
    else sortOption = { createdAt: -1 };

    const skip = (page - 1) * limit;
    const total = await Product.countDocuments(query);
    const products = await Product.find(query)
      .populate('category', 'name slug')
      .sort(sortOption)
      .skip(skip)
      .limit(parseInt(limit));

    res.status(200).json({
      success: true,
      products,
      pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route GET /api/products/:id
exports.getProductById = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('category');
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.status(200).json({ success: true, product });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route POST /api/products
exports.createProduct = async (req, res) => {
  try {
    const { name, description, keyPoints, price, comparePrice, category, videos, stock, isFeatured, tags } = req.body;

    if (!name || !description || !price || !category || !req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'Please provide all required fields and at least one image' });
    }

    let keyPointsArray = [];
    if (keyPoints) keyPointsArray = typeof keyPoints === 'string' ? JSON.parse(keyPoints) : keyPoints;

    let tagsArray = [];
    if (tags) tagsArray = typeof tags === 'string' ? JSON.parse(tags) : tags;

    let videosArray = [];
    if (videos) videosArray = typeof videos === 'string' ? JSON.parse(videos) : videos;

    const images = req.files.map((file) => ({
      url: getImageUrl(file.filename),
      publicId: file.filename,
    }));

    const product = await Product.create({
      name, description, keyPoints: keyPointsArray, price, comparePrice, category,
      videos: videosArray, stock: parseInt(stock) || 0, isFeatured: isFeatured === 'true', images, tags: tagsArray,
    });

    const populatedProduct = await product.populate('category', 'name slug');
    res.status(201).json({ message: 'Product created successfully', product: populatedProduct });
  } catch (error) {
    if (req.files) req.files.forEach((file) => deleteFile(getImageUrl(file.filename)));
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/products/:id
exports.updateProduct = async (req, res) => {
  try {
    const { name, description, keyPoints, price, comparePrice, videos, stock, isFeatured, tags } = req.body;

    let updateData = {};
    if (name) updateData.name = name;
    if (description) updateData.description = description;
    if (price) updateData.price = price;
    if (comparePrice) updateData.comparePrice = comparePrice;
    if (videos) updateData.videos = typeof videos === 'string' ? JSON.parse(videos) : videos;
    if (stock !== undefined) updateData.stock = parseInt(stock);
    if (isFeatured !== undefined) updateData.isFeatured = isFeatured === 'true';
    if (tags) updateData.tags = typeof tags === 'string' ? JSON.parse(tags) : tags;
    if (keyPoints) updateData.keyPoints = typeof keyPoints === 'string' ? JSON.parse(keyPoints) : keyPoints;

    if (req.files && req.files.length > 0) {
      const newImages = req.files.map((file) => ({
        url: getImageUrl(file.filename),
        publicId: file.filename,
      }));

      if (req.body.replaceImages === 'true') {
        const product = await Product.findById(req.params.id);
        if (product) product.images.forEach((img) => deleteFile(img.url));
        updateData.images = newImages;
      } else {
        updateData.$push = { images: { $each: newImages } };
      }
    }

    const product = await Product.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true })
      .populate('category', 'name slug');

    if (!product) {
      if (req.files) req.files.forEach((file) => deleteFile(getImageUrl(file.filename)));
      return res.status(404).json({ message: 'Product not found' });
    }

    res.status(200).json({ message: 'Product updated successfully', product });
  } catch (error) {
    if (req.files) req.files.forEach((file) => deleteFile(getImageUrl(file.filename)));
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/products/:id/stock
exports.updateProductStock = async (req, res) => {
  try {
    const { stock } = req.body;
    if (stock === undefined) return res.status(400).json({ message: 'Please provide stock value' });

    const product = await Product.findByIdAndUpdate(req.params.id, { stock: parseInt(stock) }, { new: true });
    if (!product) return res.status(404).json({ message: 'Product not found' });

    res.status(200).json({ message: 'Stock updated successfully', product });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route DELETE /api/products/:id
exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.status(200).json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
