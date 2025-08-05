// services/clientService.js
import Client from '../models/Client.js';
import User from '../models/User.js'; // Assuming User model is needed for getAdminId

class ClientService {
  // Get admin ID (for staff users, get their admin's ID)
  getAdminId(user) {
    return user.role === 'admin' ? user._id : user.adminId;
  }

  // Add new client
  async addClient(user, clientData) {
    const adminId = this.getAdminId(user);

    const client = new Client({
      ...clientData,
      adminId,
      createdBy: user._id
    });

    await client.save();
    await client.populate('createdBy', 'userName role');

    return client;
  }

  // Get all clients for admin/staff, now handling status filter
  async getClients(user, filters = {}) { // 'filters' will contain 'status' (active/inactive/all)
    const adminId = this.getAdminId(user);

    const query = { adminId };

    // Apply filters
    if (filters.type) query.type = filters.type;
    if (filters.search) {
      query.$or = [
        { name: { $regex: filters.search, $options: 'i' } },
        { phone: { $regex: filters.search, $options: 'i' } },
        { email: { $regex: filters.search, $options: 'i' } }
      ];
    }

    // --- NEW: Apply isActive filter based on status from frontend ---
    if (filters.status === 'active') {
      query.isActive = true;
    } else if (filters.status === 'inactive') {
      query.isActive = false;
    }
    // If filters.status is 'all' or undefined, no isActive filter is added,
    // meaning all clients (active and inactive) for that adminId will be returned.
    // ------------------------------------------------------------------

    const clients = await Client.find(query)
      .populate('createdBy', 'userName role')
      .sort({ createdAt: -1 });

    return clients;
  }

  // Get client by ID
  async getClientById(user, clientId) {
    const adminId = this.getAdminId(user);

    // Removed isActive: true from this query to allow viewing details of inactive clients
    const client = await Client.findOne({
      _id: clientId,
      adminId,
    }).populate('createdBy', 'userName role');

    if (!client) {
      throw new Error('Client not found');
    }

    return client;
  }

  // Update client
  async updateClient(user, clientId, updateData) {
    const adminId = this.getAdminId(user);

    // Removed isActive: true from here to allow updating inactive clients
    const client = await Client.findOneAndUpdate(
      { _id: clientId, adminId },
      updateData,
      { new: true, runValidators: true }
    ).populate('createdBy', 'userName role');

    if (!client) {
      throw new Error('Client not found');
    }

    return client;
  }

  // Delete client (soft delete)
  async deleteClient(user, clientId) {
    const adminId = this.getAdminId(user);

    // Removed isActive: true from here to allow soft deleting inactive clients if needed,
    // though the UI typically only shows delete for active.
    const client = await Client.findOneAndUpdate(
      { _id: clientId, adminId },
      { isActive: false },
      { new: true }
    );

    if (!client) {
      throw new Error('Client not found');
    }

    return client;
  }

  // Toggle client active status
  async toggleClientStatus(user, clientId) {
    const adminId = this.getAdminId(user);

    const client = await Client.findOne({
      _id: clientId,
      adminId
    });

    if (!client) {
      throw new Error('Client not found');
    }

    client.isActive = !client.isActive;
    await client.save();
    await client.populate('createdBy', 'userName role');

    return client;
  }

  // Get client details (re-using getClientById, or keep this if it has special info)
  // If getClientDetails is the same as getClientById, you can remove this method
  // and just use getClientById in your controller.
  async getClientDetails(user, clientId) {
    const adminId = this.getAdminId(user);

    const client = await Client.findOne({
      _id: clientId,
      adminId
    }).populate('createdBy', 'userName role');

    if (!client) {
      throw new Error('Client not found');
    }
    return client;
  }

  // REMOVE THIS METHOD - its functionality is now merged into getClients
  // async getClientsByStatus(user, isActive = true, filters = {}) {
  //   const adminId = this.getAdminId(user);
  //   const query = { adminId, isActive };
  //   if (filters.type) query.type = filters.type;
  //   if (filters.search) {
  //     query.$or = [
  //       { name: { $regex: filters.search, $options: 'i' } },
  //       { phone: { $regex: filters.search, $options: 'i' } },
  //       { email: { $regex: filters.search, $options: 'i' } }
  //     ];
  //   }
  //   const clients = await Client.find(query)
  //     .populate('createdBy', 'userName role')
  //     .sort({ createdAt: -1 });
  //   return clients;
  // }

  // Get client statistics
  async getClientStats(user) {
    const adminId = this.getAdminId(user);

    // Get clients by type
    const stats = await Client.aggregate([
      { $match: { adminId } },
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 }
        }
      }
    ]);

    // Get total clients (all clients regardless of isActive status)
    const totalClients = await Client.countDocuments({ adminId });

    // Calculate new clients this month (all clients created this month)
    const startOfMonth = new Date();
    startOfMonth.setDate(1);
    startOfMonth.setHours(0, 0, 0, 0);

    const newThisMonth = await Client.countDocuments({
      adminId,
      createdAt: { $gte: startOfMonth }
    });

    // Active clients (explicitly count only active ones)
    const activeClients = await Client.countDocuments({ adminId, isActive: true });

    return {
      stats,
      totalClients,
      activeClients,
      newThisMonth,
      clientsByType: stats // Add this for frontend compatibility
    };
  }

}

export default new ClientService();