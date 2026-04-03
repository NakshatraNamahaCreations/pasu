const mongoose = require('mongoose');
const slugify = require('slugify');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a category name'],
      unique: true,
      trim: true,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
    imageUrl: {
      type: String,
      required: [true, 'Please provide a category image'],
    },
    imagePublicId: {
      type: String,
      required: true, // For Cloudinary deletion
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Middleware to generate slug from name
categorySchema.pre('save', async function (next) {
  if (!this.isModified('name')) {
    return next();
  }

  this.slug = slugify(this.name, { lower: true });
  next();
});


module.exports = mongoose.model('Category', categorySchema);
