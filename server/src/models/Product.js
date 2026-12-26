import mongoose from 'mongoose';

export const CATEGORIES = [
  'Electronics',
  'Mobile & Gadgets',
  'Home Appliances',
  'Furniture',
  'Automotive',
  'Fashion',
  'Certificates',
  'Other',
];

export const RECORD_TYPES = ['product', 'certificate'];

export const WARRANTY_UNITS = ['days', 'months', 'years'];
export const SERVICE_TYPES = ['repair', 'service', 'inspection', 'replacement', 'other'];

const serviceRecordSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: SERVICE_TYPES,
      default: 'service',
    },
    date: {
      type: String,
      required: [true, 'Service date is required.'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Service date must be in YYYY-MM-DD format.'],
    },
    cost: {
      type: Number,
      default: null,
      min: [0, 'Service cost cannot be negative.'],
    },
    technician: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Technician name is too long.'],
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Service notes are too long.'],
    },
  },
  {
    _id: true,
    timestamps: true,
  },
);

const productSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    // "product" (default) or "certificate" (extra certificates option).
    recordType: {
      type: String,
      enum: RECORD_TYPES,
      default: 'product',
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Product name is required.'],
      trim: true,
      maxlength: [120, 'Product name is too long.'],
    },
    brand: {
      type: String,
      trim: true,
      default: '',
      maxlength: [80, 'Brand is too long.'],
    },
    category: {
      type: String,
      enum: CATEGORIES,
      default: 'Other',
      index: true,
    },
    purchaseDate: {
      type: String,
      required: [true, 'Purchase date is required.'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Purchase date must be in YYYY-MM-DD format.'],
    },
    warrantyValue: {
      type: Number,
      required: [true, 'Warranty length is required.'],
      min: [0.01, 'Warranty length must be greater than zero.'],
    },
    warrantyUnit: {
      type: String,
      enum: WARRANTY_UNITS,
      default: 'months',
    },
    price: {
      type: Number,
      default: null,
      min: [0, 'Purchase amount cannot be negative.'],
    },
    store: {
      type: String,
      trim: true,
      default: '',
      maxlength: [120, 'Store name is too long.'],
    },
    notes: {
      type: String,
      trim: true,
      default: '',
      maxlength: [2000, 'Notes are too long.'],
    },
    bill: {
      type: String,
      default: null,
    },
    isSample: {
      type: Boolean,
      default: false,
    },
    // Reminder days that have already been emailed (e.g. [9, 2]).
    reminderSentDays: {
      type: [Number],
      default: [],
    },
    serviceHistory: {
      type: [serviceRecordSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform(_doc, ret) {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.owner;
        if (ret.createdAt instanceof Date) ret.createdAt = ret.createdAt.getTime();
        if (ret.updatedAt instanceof Date) ret.updatedAt = ret.updatedAt.getTime();
        return ret;
      },
    },
  },
);

productSchema.index({ owner: 1, createdAt: -1 });
productSchema.index({ owner: 1, recordType: 1, createdAt: -1 });

export const Product = mongoose.model('Product', productSchema);
