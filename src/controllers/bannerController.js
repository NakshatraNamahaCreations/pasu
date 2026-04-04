const Banner = require('../models/Banner');
const cloudinary = require('../config/cloudinary');

const deleteCloudinaryImage = async (publicId) => {
  if (!publicId) return;
  try { await cloudinary.uploader.destroy(publicId); } catch (_) {}
};

// @route GET /api/banners
exports.getBanners = async (req, res) => {
  try {
    const banners = await Banner.find({ isActive: true })
      .sort({ sortOrder: 1, createdAt: -1 });
    res.status(200).json({ success: true, banners });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route GET /api/banners/all
exports.getAllBanners = async (req, res) => {
  try {
    const banners = await Banner.find().sort({ sortOrder: 1, createdAt: -1 });
    res.status(200).json({ success: true, banners });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route POST /api/banners
exports.createBanner = async (req, res) => {
  try {
    const { title, linkType, linkId } = req.body;

    if (!title || !req.file) {
      return res.status(400).json({ message: 'Please provide title and image' });
    }

    const banner = await Banner.create({
      title,
      imageUrl: req.file.path,          // Cloudinary secure URL
      imagePublicId: req.file.filename, // Cloudinary public_id
      linkType,
      linkId: linkId || null,
    });

    res.status(201).json({ message: 'Banner created successfully', banner });
  } catch (error) {
    if (req.file) await deleteCloudinaryImage(req.file.filename);
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/banners/:id/toggle
exports.toggleBanner = async (req, res) => {
  try {
    const banner = await Banner.findById(req.params.id);
    if (!banner) return res.status(404).json({ message: 'Banner not found' });

    banner.isActive = !banner.isActive;
    await banner.save();
    res.status(200).json({ message: 'Banner updated successfully', banner });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route PUT /api/banners/:id/order
exports.updateBannerOrder = async (req, res) => {
  try {
    const { sortOrder } = req.body;
    const banner = await Banner.findByIdAndUpdate(req.params.id, { sortOrder }, { new: true });
    if (!banner) return res.status(404).json({ message: 'Banner not found' });
    res.status(200).json({ message: 'Banner order updated', banner });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @route DELETE /api/banners/:id
exports.deleteBanner = async (req, res) => {
  try {
    const banner = await Banner.findByIdAndDelete(req.params.id);
    if (!banner) return res.status(404).json({ message: 'Banner not found' });

    await deleteCloudinaryImage(banner.imagePublicId);
    res.status(200).json({ message: 'Banner deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
