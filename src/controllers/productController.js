const Product = require('../models/Product');
const cloudinary = require('../config/cloudinary');

const deleteCloudinaryImage = async (publicId) => {
  if (!publicId) return;
  try { await cloudinary.uploader.destroy(publicId); } catch (_) {}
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
    const {
      name, description, keyPoints, price, comparePrice, category,
      videos, stock, isFeatured, tags,
      productType, variants,
      manufacturer, composition, form, dosage, sideEffects,
      storageConditions, prescriptionRequired, countryOfOrigin, hsn,
    } = req.body;

    if (!name || !description || !category) {
      return res.status(400).json({ message: 'Please provide name, description and category' });
    }
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ message: 'Please upload at least one image' });
    }

    const type = productType || 'single';

    if (type === 'single' && !price) {
      return res.status(400).json({ message: 'Please provide a price for single products' });
    }

    let parsedVariants = [];
    if (type === 'variant') {
      parsedVariants = variants ? (typeof variants === 'string' ? JSON.parse(variants) : variants) : [];
      if (parsedVariants.length === 0) {
        return res.status(400).json({ message: 'Please provide at least one variant' });
      }
    }

    let keyPointsArray = [];
    if (keyPoints) keyPointsArray = typeof keyPoints === 'string' ? JSON.parse(keyPoints) : keyPoints;

    let tagsArray = [];
    if (tags) tagsArray = typeof tags === 'string' ? JSON.parse(tags) : tags;

    let videosArray = [];
    if (videos) videosArray = typeof videos === 'string' ? JSON.parse(videos) : videos;

    // req.file.path = Cloudinary URL, req.file.filename = Cloudinary public_id
    const images = req.files.map((file) => ({
      url: file.path,
      publicId: file.filename,
    }));

    const productData = {
      name, description, category,
      keyPoints: keyPointsArray,
      videos: videosArray,
      isFeatured: isFeatured === 'true',
      images,
      tags: tagsArray,
      productType: type,
      manufacturer: manufacturer || '',
      composition: composition || '',
      form: form || 'Other',
      dosage: dosage || '',
      sideEffects: sideEffects || '',
      storageConditions: storageConditions || '',
      prescriptionRequired: prescriptionRequired === 'true',
      countryOfOrigin: countryOfOrigin || '',
      hsn: hsn || '',
    };

    if (type === 'variant') {
      productData.variants = parsedVariants;
    } else {
      productData.price = parseFloat(price);
      productData.comparePrice = comparePrice ? parseFloat(comparePrice) : undefined;
      productData.stock = parseInt(stock) || 0;
    }

    const product = await Product.create(productData);
    const populatedProduct = await product.populate('category', 'name slug');
    res.status(201).json({ message: 'Product created successfully', product: populatedProduct });
  } catch (error) {
    if (req.files) {
      for (const file of req.files) await deleteCloudinaryImage(file.filename);
    }
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/products/:id
exports.updateProduct = async (req, res) => {
  try {
    const {
      name, description, keyPoints, price, comparePrice, videos, stock, isFeatured, tags,
      productType, variants,
      manufacturer, composition, form, dosage, sideEffects,
      storageConditions, prescriptionRequired, countryOfOrigin, hsn,
    } = req.body;

    let updateData = {};

    if (name) updateData.name = name;
    if (description) updateData.description = description;
    if (videos) updateData.videos = typeof videos === 'string' ? JSON.parse(videos) : videos;
    if (isFeatured !== undefined) updateData.isFeatured = isFeatured === 'true';
    if (tags) updateData.tags = typeof tags === 'string' ? JSON.parse(tags) : tags;
    if (keyPoints) updateData.keyPoints = typeof keyPoints === 'string' ? JSON.parse(keyPoints) : keyPoints;

    if (manufacturer !== undefined) updateData.manufacturer = manufacturer;
    if (composition !== undefined) updateData.composition = composition;
    if (form !== undefined) updateData.form = form;
    if (dosage !== undefined) updateData.dosage = dosage;
    if (sideEffects !== undefined) updateData.sideEffects = sideEffects;
    if (storageConditions !== undefined) updateData.storageConditions = storageConditions;
    if (prescriptionRequired !== undefined) updateData.prescriptionRequired = prescriptionRequired === 'true';
    if (countryOfOrigin !== undefined) updateData.countryOfOrigin = countryOfOrigin;
    if (hsn !== undefined) updateData.hsn = hsn;

    if (productType) updateData.productType = productType;

    if (productType === 'variant' || (!productType && variants)) {
      const parsedVariants = variants ? (typeof variants === 'string' ? JSON.parse(variants) : variants) : [];
      if (parsedVariants.length > 0) {
        updateData.variants = parsedVariants;
        updateData.price = parsedVariants[0].price;
        updateData.comparePrice = parsedVariants[0].comparePrice;
        updateData.stock = parsedVariants.reduce((sum, v) => sum + (parseInt(v.stock) || 0), 0);
      }
    } else {
      if (price) updateData.price = parseFloat(price);
      if (comparePrice !== undefined) updateData.comparePrice = parseFloat(comparePrice) || undefined;
      if (stock !== undefined) updateData.stock = parseInt(stock);
    }

    if (req.files && req.files.length > 0) {
      const newImages = req.files.map((file) => ({
        url: file.path,
        publicId: file.filename,
      }));

      if (req.body.replaceImages === 'true') {
        const existing = await Product.findById(req.params.id);
        if (existing) {
          for (const img of existing.images) await deleteCloudinaryImage(img.publicId);
        }
        updateData.images = newImages;
      } else {
        updateData.$push = { images: { $each: newImages } };
      }
    }

    const product = await Product.findByIdAndUpdate(req.params.id, updateData, { new: true, runValidators: true })
      .populate('category', 'name slug');

    if (!product) {
      if (req.files) {
        for (const file of req.files) await deleteCloudinaryImage(file.filename);
      }
      return res.status(404).json({ message: 'Product not found' });
    }

    res.status(200).json({ message: 'Product updated successfully', product });
  } catch (error) {
    if (req.files) {
      for (const file of req.files) await deleteCloudinaryImage(file.filename);
    }
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/products/:id/stock
exports.updateProductStock = async (req, res) => {
  try {
    const { stock, variantId, variantStock } = req.body;

    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    if (product.productType === 'variant' && variantId) {
      const variant = product.variants.id(variantId);
      if (!variant) return res.status(404).json({ message: 'Variant not found' });
      variant.stock = parseInt(variantStock);
      product.stock = product.variants.reduce((sum, v) => sum + v.stock, 0);
      product.price = product.variants[0]?.price || product.price;
    } else if (stock !== undefined) {
      product.stock = parseInt(stock);
    } else {
      return res.status(400).json({ message: 'Please provide stock value' });
    }

    await product.save();
    res.status(200).json({ message: 'Stock updated successfully', product });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/products/:id/featured  — toggle isFeatured
exports.toggleFeatured = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ message: 'Product not found' });
    product.isFeatured = !product.isFeatured;
    await product.save();
    res.status(200).json({
      success: true,
      isFeatured: product.isFeatured,
      message: `Product ${product.isFeatured ? 'marked as featured' : 'removed from featured'}`,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route DELETE /api/products/:id  (soft delete)
exports.deleteProduct = async (req, res) => {
  try {
    const product = await Product.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!product) return res.status(404).json({ message: 'Product not found' });
    res.status(200).json({ message: 'Product deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
