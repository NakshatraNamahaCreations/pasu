const mongoose = require('mongoose');

const bannerSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide a banner title'],
      trim: true,
    },
    imageUrl: {
      type: String,
      required: [true, 'Please provide a banner image'],
    },
    imagePublicId: {
      type: String,
      required: true, // For Cloudinary deletion
    },
    linkType: {
      type: String,
      enum: ['category', 'product', 'none'],
      default: 'none',
    },
    linkId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      // Can reference Category or Product based on linkType
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

// Index for faster queries
bannerSchema.index({ isActive: 1, sortOrder: 1 });

module.exports = mongoose.model('Banner', bannerSchema);
