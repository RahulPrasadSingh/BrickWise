// models/Bill.js
import mongoose from 'mongoose';

const billItemSchema = new mongoose.Schema({
  description: {
    type: String,
    required: true,
    trim: true
  },
  unit: {
    type: String,
    required: true,
    trim: true
  },
  rate: {
    type: Number,
    required: true,
    min: 0
  },
  quantity: {
    type: Number,
    required: true,
    min: 0
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  }
});

const billSchema = new mongoose.Schema({
  billNumber: {
    type: String,
    // removed 'required: true' here. The pre-save hook will ensure it's set for new documents.
    unique: true,
    sparse: true // Add sparse index to allow multiple documents with null billNumber (only for documents that are not yet saved by the pre-save hook)
  },
  clientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Client',
    required: true
  },
  projectTitle: {
    type: String,
    required: true,
    trim: true
  },
  items: [billItemSchema],
  totalAmount: {
    type: Number,
    required: true,
    min: 0
  },
  status: {
    type: String,
    enum: ['draft', 'pending_approval', 'approved', 'published', 'paid'],
    default: 'draft'
  },
  paymentStatus: {
    type: String,
    enum: ['unpaid', 'paid'],
    default: 'unpaid'
  },
  paymentDetails: {
    paymentDate: {
      type: Date
    },
    paymentMode: {
      type: String,
      enum: ['cash', 'bank', 'cheque', 'upi', 'card']
    },
    transactionRecord: {
      filename: String,
      originalName: String,
      mimetype: String,
      size: Number,
      path: String
    },
    remarks: {
      type: String,
      trim: true
    }
  },
  remarks: {
    type: String,
    trim: true
  },
  adminId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  approvedAt: {
    type: Date
  },
  publishedAt: {
    type: Date
  },
  paidAt: {
    type: Date
  }
}, {
  timestamps: true
});

// Generate bill number before saving
billSchema.pre('save', async function(next) {
  // Only generate if it's a new document AND billNumber is not already set
  if (this.isNew && !this.billNumber) {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    
    // Count bills for this admin this month
    const billCount = await this.constructor.countDocuments({
      adminId: this.adminId,
      createdAt: {
        $gte: new Date(year, date.getMonth(), 1),
        $lt: new Date(year, date.getMonth() + 1, 1)
      }
    });
    
    this.billNumber = `BILL-${year}${month}-${String(billCount + 1).padStart(4, '0')}`;
  }
  next();
});

// Index for faster queries
billSchema.index({ adminId: 1 });
billSchema.index({ clientId: 1 });
billSchema.index({ status: 1 });
billSchema.index({ paymentStatus: 1 });
billSchema.index({ billNumber: 1 });

export default mongoose.model('Bill', billSchema);
