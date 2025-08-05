// models/FinancialStatement.js
import mongoose from 'mongoose';

const financialStatementSchema = new mongoose.Schema({
  entryNumber: {
    type: String,
    required: true,
    unique: true
  },
  billId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Bill',
    required: true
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
  amountReceived: {
    type: Number,
    required: true,
    min: 0
  },
  paymentMode: {
    type: String,
    required: true,
    enum: ['cash', 'bank', 'cheque', 'upi', 'card']
  },
  paymentDate: {
    type: Date,
    required: true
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
  }
}, {
  timestamps: true
});

// Generate entry number before saving
financialStatementSchema.pre('save', async function(next) {
  if (this.isNew && !this.entryNumber) {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    
    // Count entries for this admin this month
    const entryCount = await this.constructor.countDocuments({
      adminId: this.adminId,
      createdAt: {
        $gte: new Date(year, date.getMonth(), 1),
        $lt: new Date(year, date.getMonth() + 1, 1)
      }
    });
    
    this.entryNumber = `FS-${year}${month}-${String(entryCount + 1).padStart(4, '0')}`;
  }
  next();
});

// Index for faster queries
financialStatementSchema.index({ adminId: 1 });
financialStatementSchema.index({ clientId: 1 });
financialStatementSchema.index({ billId: 1 });
financialStatementSchema.index({ paymentDate: 1 });
financialStatementSchema.index({ entryNumber: 1 });

export default mongoose.model('FinancialStatement', financialStatementSchema);