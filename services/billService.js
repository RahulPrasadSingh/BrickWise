// services/billService.js
import Bill from '../models/Bill.js';
import Client from '../models/Client.js';

class BillService {
  // Get admin ID (for staff users, get their admin's ID)
  getAdminId(user) {
    return user.role === 'admin' ? user._id : user.adminId;
  }

  // Create new bill
  async createBill(user, billData) {
    const adminId = this.getAdminId(user);

    // Verify client exists and belongs to admin
    const client = await Client.findOne({ 
      _id: billData.clientId, 
      adminId,
      isActive: true 
    });

    if (!client) {
      throw new Error('Client not found or inactive');
    }

    // Calculate total amount
    const totalAmount = billData.items.reduce((sum, item) => {
      return sum + (item.rate * item.quantity);
    }, 0);

    // Set status based on user role and action
    let status = 'draft';
    if (billData.action === 'publish' && user.role === 'admin') {
      status = 'published';
    } else if (billData.action === 'send_for_approval' && user.role === 'staff') {
      status = 'pending_approval';
    }

    const bill = new Bill({
      clientId: billData.clientId,
      projectTitle: billData.projectTitle,
      items: billData.items.map(item => ({
        ...item,
        amount: item.rate * item.quantity
      })),
      totalAmount,
      status,
      remarks: billData.remarks,
      adminId,
      createdBy: user._id,
      publishedAt: status === 'published' ? new Date() : undefined
    });

    await bill.save();
    await bill.populate([
      { path: 'clientId', select: 'name type phone email' },
      { path: 'createdBy', select: 'userName role' }
    ]);

    return bill;
  }

  // Get bills with filters
  async getBills(user, filters = {}) {
    const adminId = this.getAdminId(user);
    const query = { adminId };

    // Apply filters
    if (filters.status) query.status = filters.status;
    if (filters.paymentStatus) query.paymentStatus = filters.paymentStatus;
    if (filters.clientId) query.clientId = filters.clientId;
    if (filters.createdBy && user.role === 'admin') query.createdBy = filters.createdBy;

    // For staff, only show their own bills or published/approved bills
    if (user.role === 'staff') {
      query.$or = [
        { createdBy: user._id },
        { status: { $in: ['published', 'approved', 'paid'] } }
      ];
    }

    // Search functionality
    if (filters.search) {
      const clients = await Client.find({
        adminId,
        $or: [
          { name: { $regex: filters.search, $options: 'i' } },
          { phone: { $regex: filters.search, $options: 'i' } }
        ]
      }).select('_id');

      const clientIds = clients.map(c => c._id);
      
      query.$or = [
        ...(query.$or || []),
        { clientId: { $in: clientIds } },
        { projectTitle: { $regex: filters.search, $options: 'i' } },
        { billNumber: { $regex: filters.search, $options: 'i' } }
      ];
    }

    const bills = await Bill.find(query)
      .populate('clientId', 'name type phone email')
      .populate('createdBy', 'userName role')
      .populate('approvedBy', 'userName role')
      .sort({ createdAt: -1 });

    return bills;
  }

  // Get bill by ID
  async getBillById(user, billId) {
    const adminId = this.getAdminId(user);
    
    const query = { _id: billId, adminId };
    
    // For staff, additional restrictions
    if (user.role === 'staff') {
      query.$or = [
        { createdBy: user._id },
        { status: { $in: ['published', 'approved', 'paid'] } }
      ];
    }

    const bill = await Bill.findOne(query)
      .populate('clientId', 'name type phone email address')
      .populate('createdBy', 'userName role')
      .populate('approvedBy', 'userName role');

    if (!bill) {
      throw new Error('Bill not found or access denied');
    }

    return bill;
  }

  // Update bill (only drafts and pending approval can be updated)
  async updateBill(user, billId, updateData) {
    const adminId = this.getAdminId(user);
    
    const bill = await Bill.findOne({ 
      _id: billId, 
      adminId,
      status: { $in: ['draft', 'pending_approval'] }
    });

    if (!bill) {
      throw new Error('Bill not found or cannot be updated');
    }

    // Check permissions
    if (user.role === 'staff' && bill.createdBy.toString() !== user._id.toString()) {
      throw new Error('You can only update your own bills');
    }

    // Recalculate total if items are updated
    if (updateData.items) {
      updateData.totalAmount = updateData.items.reduce((sum, item) => {
        return sum + (item.rate * item.quantity);
      }, 0);

      updateData.items = updateData.items.map(item => ({
        ...item,
        amount: item.rate * item.quantity
      }));
    }

    // Handle status changes
    if (updateData.action) {
      if (updateData.action === 'publish' && user.role === 'admin') {
        updateData.status = 'published';
        updateData.publishedAt = new Date();
      } else if (updateData.action === 'send_for_approval' && user.role === 'staff') {
        updateData.status = 'pending_approval';
      }
      delete updateData.action;
    }

    Object.assign(bill, updateData);
    await bill.save();
    
    await bill.populate([
      { path: 'clientId', select: 'name type phone email address' },
      { path: 'createdBy', select: 'userName role' },
      { path: 'approvedBy', select: 'userName role' }
    ]);

    return bill;
  }

  // Approve bill (admin only)
  async approveBill(user, billId) {
    if (user.role !== 'admin') {
      throw new Error('Only admin can approve bills');
    }

    const adminId = this.getAdminId(user);
    
    const bill = await Bill.findOne({
      _id: billId,
      adminId,
      status: 'pending_approval'
    });

    if (!bill) {
      throw new Error('Bill not found or not pending approval');
    }

    bill.status = 'approved';
    bill.approvedBy = user._id;
    bill.approvedAt = new Date();

    await bill.save();
    
    await bill.populate([
      { path: 'clientId', select: 'name type phone email' },
      { path: 'createdBy', select: 'userName role' },
      { path: 'approvedBy', select: 'userName role' }
    ]);

    return bill;
  }

  // Mark bill as paid
  async markBillAsPaid(user, billId, paymentData) {
    const adminId = this.getAdminId(user);
    
    const bill = await Bill.findOne({
      _id: billId,
      adminId,
      status: { $in: ['published', 'approved'] },
      paymentStatus: 'unpaid'
    });

    if (!bill) {
      throw new Error('Bill not found or cannot be marked as paid');
    }

    bill.paymentStatus = 'paid';
    bill.status = 'paid';
    bill.paidAt = new Date();
    bill.paymentDetails = {
      paymentDate: new Date(paymentData.paymentDate),
      paymentMode: paymentData.paymentMode,
      remarks: paymentData.remarks,
      transactionRecord: paymentData.transactionRecord
    };

    await bill.save();
    
    await bill.populate([
      { path: 'clientId', select: 'name type phone email address' },
      { path: 'createdBy', select: 'userName role' }
    ]);

    // Create financial statement entry
    try {
      const financialService = await import('./financialService.js');
      await financialService.default.createFinancialEntry(bill, user);
    } catch (error) {
      console.error('Failed to create financial entry:', error);
      // Don't throw error here to avoid breaking the bill payment process
    }

    return bill;
  }

  // Get pending approvals (admin only)
  async getPendingApprovals(user) {
    if (user.role !== 'admin') {
      throw new Error('Only admin can view pending approvals');
    }

    const adminId = this.getAdminId(user);
    
    const bills = await Bill.find({
      adminId,
      status: 'pending_approval'
    })
    .populate('clientId', 'name type phone email')
    .populate('createdBy', 'userName role')
    .sort({ createdAt: -1 });

    return bills;
  }

  // Get client bills
  async getClientBills(user, clientId) {
    const adminId = this.getAdminId(user);
    
    // Verify client exists and belongs to admin
    const client = await Client.findOne({ _id: clientId, adminId });
    if (!client) {
      throw new Error('Client not found');
    }

    const query = {
      clientId,
      adminId,
      status: { $in: ['published', 'approved', 'paid'] }
    };

    const bills = await Bill.find(query)
      .populate('createdBy', 'userName role')
      .sort({ createdAt: -1 });

    return bills;
  }

  // Get bill statistics
  async getBillStats(user) {
    const adminId = this.getAdminId(user);
    
    const stats = await Bill.aggregate([
      { $match: { adminId } },
      {
        $group: {
          _id: null,
          totalBills: { $sum: 1 },
          draftBills: {
            $sum: { $cond: [{ $eq: ['$status', 'draft'] }, 1, 0] }
          },
          pendingApproval: {
            $sum: { $cond: [{ $eq: ['$status', 'pending_approval'] }, 1, 0] }
          },
          publishedBills: {
            $sum: { $cond: [{ $in: ['$status', ['published', 'approved']] }, 1, 0] }
          },
          paidBills: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, 1, 0] }
          },
          unpaidBills: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'unpaid'] }, 1, 0] }
          },
          totalRevenue: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$totalAmount', 0] }
          },
          pendingRevenue: {
            $sum: { $cond: [{ $eq: ['$paymentStatus', 'unpaid'] }, '$totalAmount', 0] }
          }
        }
      }
    ]);

    return stats[0] || {
      totalBills: 0,
      draftBills: 0,
      pendingApproval: 0,
      publishedBills: 0,
      paidBills: 0,
      unpaidBills: 0,
      totalRevenue: 0,
      pendingRevenue: 0
    };
  }

  // Delete bill (only drafts can be deleted)
  async deleteBill(user, billId) {
    const adminId = this.getAdminId(user);
    
    const bill = await Bill.findOne({
      _id: billId,
      adminId,
      status: 'draft'
    });

    if (!bill) {
      throw new Error('Bill not found or cannot be deleted');
    }

    // Check permissions
    if (user.role === 'staff' && bill.createdBy.toString() !== user._id.toString()) {
      throw new Error('You can only delete your own draft bills');
    }

    await Bill.findByIdAndDelete(billId);
    return bill;
  }
}

export default new BillService();