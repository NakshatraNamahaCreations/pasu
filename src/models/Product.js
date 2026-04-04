const mongoose = require('mongoose');
const slugify = require('slugify');

const variantSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true }, // e.g. "10ml", "20ml", "500mg"
    price: { type: Number, required: true, min: [0, 'Price cannot be negative'] },
    comparePrice: { type: Number, min: [0, 'Compare price cannot be negative'] },
    stock: { type: Number, required: true, min: [0, 'Stock cannot be negative'], default: 0 },
    sku: { type: String, default: '' },
  },
  { _id: true }
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a product name'],
      trim: true,
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
    },
    description: {
      type: String,
      required: [true, 'Please provide a description'],
    },
    keyPoints: [String],

    // ── Product type ───────────────────────────────────────
    // 'single'  → uses root price / comparePrice / stock
    // 'variant' → uses variants array; root price/stock auto-derived
    productType: {
      type: String,
      enum: ['single', 'variant'],
      default: 'single',
    },

    // Root price & stock (required for single; auto-set for variant)
    price: {
      type: Number,
      min: [0, 'Price cannot be negative'],
    },
    comparePrice: {
      type: Number,
      min: [0, 'Compare price cannot be negative'],
    },
    stock: {
      type: Number,
      min: [0, 'Stock cannot be negative'],
      default: 0,
    },

    // Variants (only used when productType === 'variant')
    variants: [variantSchema],

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Please provide a category'],
    },
    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String, required: true },
      },
    ],
    videos: [
      {
        videoLink: { type: String, default: '' },
        point: { type: String, default: '' },
      },
    ],
    isActive: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    tags: [String],

    // ── Medical / Medicine Fields ──────────────────────────
    manufacturer: { type: String, default: '' },
    composition: { type: String, default: '' },      // Active ingredients / formula
    form: {
      type: String,
      enum: ['Tablet', 'Capsule', 'Syrup', 'Injection', 'Cream', 'Ointment', 'Drops', 'Powder', 'Gel', 'Spray', 'Other'],
      default: 'Other',
    },
    dosage: { type: String, default: '' },           // e.g. "1 tablet twice daily"
    sideEffects: { type: String, default: '' },
    storageConditions: { type: String, default: '' },
    prescriptionRequired: { type: Boolean, default: false },
    countryOfOrigin: { type: String, default: '' },
    hsn: { type: String, default: '' },              // HSN code for GST billing
  },
  { timestamps: true }
);

// Auto-generate slug from name
productSchema.pre('save', async function (next) {
  if (!this.isModified('name')) return next();
  this.slug = slugify(this.name, { lower: true, replacement: '-' });
  next();
});

// For variant products: sync root price / stock from variants so search/filter still works
productSchema.pre('save', function (next) {
  if (this.productType === 'variant' && this.variants && this.variants.length > 0) {
    this.price = this.variants[0].price;
    this.comparePrice = this.variants[0].comparePrice;
    this.stock = this.variants.reduce((sum, v) => sum + v.stock, 0);
  }
  next();
});

productSchema.index({ category: 1 });
productSchema.index({ isActive: 1 });

module.exports = mongoose.model('Product', productSchema);
