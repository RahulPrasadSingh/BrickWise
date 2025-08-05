// services/financialService.js
import FinancialStatement from '../models/FinancialStatement.js';

class FinancialService {
  // Get admin ID (for staff users, get their admin's ID)
  getAdminId(user) {
    return user.role === 'admin' ? user._id : user.adminId;
  }

  // Create financial entry when bill is paid
  async createFinancialEntry(bill, paidByUser) {
    const adminId = this.getAdminId(paidByUser);

    const financialEntry = new FinancialStatement({
      billId: bill._id,
      clientId: bill.clientId._id || bill.clientId,
      projectTitle: bill.projectTitle,
      amountReceived: bill.totalAmount,
      paymentMode: bill.paymentDetails.paymentMode,
      paymentDate: bill.paymentDetails.paymentDate,
      transactionRecord: bill.paymentDetails.transactionRecord,
      remarks: bill.paymentDetails.remarks,
      adminId,
      createdBy: paidByUser._id
    });

    await financialEntry.save();
    await financialEntry.populate([
      { path: 'billId', select: 'billNumber projectTitle' },
      { path: 'clientId', select: 'name type phone email' },
      { path: 'createdBy', select: 'userName role' }
    ]);

    return financialEntry;
  }

  // Get all financial statements
  async getFinancialStatements(user, filters = {}) {
    const adminId = this.getAdminId(user);
    const query = { adminId };

    // Apply filters
    if (filters.clientId) query.clientId = filters.clientId;
    if (filters.paymentMode) query.paymentMode = filters.paymentMode;
    if (filters.startDate || filters.endDate) {
      query.paymentDate = {};
      if (filters.startDate) query.paymentDate.$gte = new Date(filters.startDate);
      if (filters.endDate) query.paymentDate.$lte = new Date(filters.endDate);
    }

    // Search functionality
    if (filters.search) {
      query.$or = [
        { projectTitle: { $regex: filters.search, $options: 'i' } },
        { entryNumber: { $regex: filters.search, $options: 'i' } },
        { remarks: { $regex: filters.search, $options: 'i' } }
      ];
    }

    const statements = await FinancialStatement.find(query)
      .populate('billId', 'billNumber')
      .populate('clientId', 'name type phone email')
      .populate('createdBy', 'userName role')
      .sort({ paymentDate: -1, createdAt: -1 });

    return statements;
  }

  // Get financial statement by ID
  async getFinancialStatementById(user, statementId) {
    const adminId = this.getAdminId(user);

    const statement = await FinancialStatement.findOne({
      _id: statementId,
      adminId
    })
    .populate('billId', 'billNumber projectTitle items totalAmount')
    .populate('clientId', 'name type phone email address')
    .populate('createdBy', 'userName role');

    if (!statement) {
      throw new Error('Financial statement not found');
    }

    return statement;
  }

  // Get financial statistics
  async getFinancialStats(user, filters = {}) {
    const adminId = this.getAdminId(user);
    const matchQuery = { adminId };

    // Apply date filters if provided
    if (filters.startDate || filters.endDate) {
      matchQuery.paymentDate = {};
      if (filters.startDate) matchQuery.paymentDate.$gte = new Date(filters.startDate);
      if (filters.endDate) matchQuery.paymentDate.$lte = new Date(filters.endDate);
    }

    const stats = await FinancialStatement.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: null,
          totalEntries: { $sum: 1 },
          totalRevenue: { $sum: '$amountReceived' },
          cashPayments: {
            $sum: { $cond: [{ $eq: ['$paymentMode', 'cash'] }, '$amountReceived', 0] }
          },
          bankPayments: {
            $sum: { $cond: [{ $eq: ['$paymentMode', 'bank'] }, '$amountReceived', 0] }
          },
          chequePayments: {
            $sum: { $cond: [{ $eq: ['$paymentMode', 'cheque'] }, '$amountReceived', 0] }
          },
          upiPayments: {
            $sum: { $cond: [{ $eq: ['$paymentMode', 'upi'] }, '$amountReceived', 0] }
          },
          cardPayments: {
            $sum: { $cond: [{ $eq: ['$paymentMode', 'card'] }, '$amountReceived', 0] }
          },
          avgPayment: { $avg: '$amountReceived' }
        }
      }
    ]);

    // Get monthly revenue for the current year
    const currentYear = new Date().getFullYear();
    const monthlyRevenue = await FinancialStatement.aggregate([
      {
        $match: {
          adminId,
          paymentDate: {
            $gte: new Date(currentYear, 0, 1),
            $lt: new Date(currentYear + 1, 0, 1)
          }
        }
      },
      {
        $group: {
          _id: { $month: '$paymentDate' },
          revenue: { $sum: '$amountReceived' },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id': 1 } }
    ]);

    // Get top clients by revenue
    const topClients = await FinancialStatement.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$clientId',
          totalRevenue: { $sum: '$amountReceived' },
          transactionCount: { $sum: 1 }
        }
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: 'clients',
          localField: '_id',
          foreignField: '_id',
          as: 'client'
        }
      },
      { $unwind: '$client' },
      {
        $project: {
          clientName: '$client.name',
          clientType: '$client.type',
          totalRevenue: 1,
          transactionCount: 1
        }
      }
    ]);

    return {
      summary: stats[0] || {
        totalEntries: 0,
        totalRevenue: 0,
        cashPayments: 0,
        bankPayments: 0,
        chequePayments: 0,
        upiPayments: 0,
        cardPayments: 0,
        avgPayment: 0
      },
      monthlyRevenue,
      topClients
    };
  }

  // Get client financial history
  async getClientFinancialHistory(user, clientId) {
    const adminId = this.getAdminId(user);

    const statements = await FinancialStatement.find({
      adminId,
      clientId
    })
    .populate('billId', 'billNumber')
    .populate('createdBy', 'userName role')
    .sort({ paymentDate: -1 });

    // Calculate client totals
    const clientStats = await FinancialStatement.aggregate([
      { $match: { adminId, clientId: new mongoose.Types.ObjectId(clientId) } },
      {
        $group: {
          _id: null,
          totalPaid: { $sum: '$amountReceived' },
          transactionCount: { $sum: 1 },
          avgPayment: { $avg: '$amountReceived' },
          lastPayment: { $max: '$paymentDate' }
        }
      }
    ]);

    return {
      statements,
      stats: clientStats[0] || {
        totalPaid: 0,
        transactionCount: 0,
        avgPayment: 0,
        lastPayment: null
      }
    };
  }

  // Update financial statement (limited fields)
  async updateFinancialStatement(user, statementId, updateData) {
    const adminId = this.getAdminId(user);

    // Only allow updating certain fields
    const allowedUpdates = ['remarks'];
    const updates = {};
    
    Object.keys(updateData).forEach(key => {
      if (allowedUpdates.includes(key)) {
        updates[key] = updateData[key];
      }
    });

    const statement = await FinancialStatement.findOneAndUpdate(
      { _id: statementId, adminId },
      updates,
      { new: true, runValidators: true }
    )
    .populate('billId', 'billNumber projectTitle')
    .populate('clientId', 'name type phone email')
    .populate('createdBy', 'userName role');

    if (!statement) {
      throw new Error('Financial statement not found');
    }

    return statement;
  }
}

export default new FinancialService();