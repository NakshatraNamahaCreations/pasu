const Banner = require('../models/Banner');
const fs = require('fs');
const path = require('path');

const getBaseUrl = () => `http://localhost:${process.env.PORT || 5000}`;
const getImageUrl = (filename) => `${getBaseUrl()}/uploads/${filename}`;

const deleteFile = (imageUrl) => {
  if (!imageUrl) return;
  // Extract filename from full URL
  imageUrl = imageUrl.replace(/^https?:\/\/[^/]+/, '');
  const filePath = path.join(__dirname, '../../', imageUrl);
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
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
      imageUrl: getImageUrl(req.file.filename),
      imagePublicId: req.file.filename,
      linkType,
      linkId: linkId || null,
    });

    res.status(201).json({ message: 'Banner created successfully', banner });
  } catch (error) {
    if (req.file) deleteFile(getImageUrl(req.file.filename));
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

    deleteFile(banner.imageUrl);
    res.status(200).json({ message: 'Banner deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
