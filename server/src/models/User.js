import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required.'],
      trim: true,
      maxlength: [80, 'Name is too long.'],
    },
    email: {
      type: String,
      required: [true, 'Email is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [160, 'Email is too long.'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    // Access level. Only admins can open the hidden /admin portal.
    role: {
      type: String,
      enum: ['user', 'admin'],
      default: 'user',
      index: true,
    },
    // Suspended accounts keep their data but cannot sign in.
    status: {
      type: String,
      enum: ['active', 'suspended'],
      default: 'active',
      index: true,
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
    // Incremented when the password changes so old JWTs stop working.
    tokenVersion: {
      type: Number,
      default: 0,
    },
    resetTokenHash: {
      type: String,
      default: null,
      select: false,
    },
    resetTokenExpires: {
      type: Date,
      default: null,
      select: false,
    },
    // Profile image (uploaded file path like /uploads/...)
    profileImage: {
      type: String,
      default: null,
      trim: true,
      maxlength: [500, 'Profile image path is too long.'],
    },
    // Notification settings
    notificationEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
      maxlength: [160, 'Email is too long.'],
    },
    expiryRemindersEnabled: {
      type: Boolean,
      default: true,
    },
    // Days before expiry to send reminders (e.g. 9 = 1 week and 2 days).
    reminderDays: {
      type: [Number],
      default: [9, 2, 1],
    },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform(_doc, ret) {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.passwordHash;
        delete ret.resetTokenHash;
        delete ret.resetTokenExpires;
        delete ret.tokenVersion;
        return ret;
      },
    },
  },
);

userSchema.methods.setPassword = async function setPassword(password) {
  this.passwordHash = await bcrypt.hash(password, 12);
};

userSchema.methods.verifyPassword = function verifyPassword(password) {
  return bcrypt.compare(password, this.passwordHash);
};

export const User = mongoose.model('User', userSchema);
