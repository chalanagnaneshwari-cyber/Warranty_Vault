import mongoose from 'mongoose';

/**
 * Records actions taken inside the hidden admin portal so there is a durable
 * trail of who changed what. Never editable from the client.
 */
const auditLogSchema = new mongoose.Schema(
  {
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    adminName: { type: String, default: '' },
    adminEmail: { type: String, default: '' },
    action: {
      type: String,
      required: true,
      // e.g. user.suspend, user.delete, product.delete, admin.login
      index: true,
    },
    targetType: {
      type: String,
      enum: ['user', 'product', 'system'],
      default: 'system',
    },
    targetId: { type: String, default: '' },
    detail: { type: String, default: '' },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform(_doc, ret) {
        ret.id = String(ret._id);
        delete ret._id;
        delete ret.admin;
        if (ret.createdAt instanceof Date) ret.createdAt = ret.createdAt.getTime();
        if (ret.updatedAt instanceof Date) ret.updatedAt = ret.updatedAt.getTime();
        return ret;
      },
    },
  },
);

auditLogSchema.index({ createdAt: -1 });

export const AuditLog = mongoose.model('AuditLog', auditLogSchema);
