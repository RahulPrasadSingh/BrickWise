// controllers/clientController.js
import clientService from '../services/clientService.js';
import { validationResult } from 'express-validator';

class ClientController {
  // Add new client
  async addClient(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ 
          message: 'Validation failed', 
          errors: errors.array() 
        });
      }

      const client = await clientService.addClient(req.user, req.body);
      
      res.status(201).json({
        message: 'Client added successfully',
        client
      });
    } catch (error) {
      console.error('Add client error:', error);
      res.status(400).json({ 
        message: error.message || 'Failed to add client' 
      });
    }
  }

  // Get all clients
  async getClients(req, res) {
    try {
      const { type, search, page = 1, limit = 10, status } = req.query; // Capture 'status'
      
      const filters = {};
      if (type) filters.type = type;
      if (search) filters.search = search;
      if (status) filters.status = status; // Pass status directly to the service

      console.log('Getting clients with filters:', filters, 'user:', req.user?._id);
      
      // The service will now handle the isActive logic based on filters.status
      const clients = await clientService.getClients(req.user, filters);
      console.log('Retrieved clients count:', clients.length);
      
      // Simple pagination (this pagination logic is applied AFTER fetching all clients from service)
      const startIndex = (page - 1) * limit;
      const endIndex = page * limit;
      const paginatedClients = clients.slice(startIndex, endIndex);

      const response = {
        message: 'Clients retrieved successfully',
        clients: paginatedClients,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(clients.length / limit),
          totalClients: clients.length,
          hasNext: endIndex < clients.length,
          hasPrev: startIndex > 0
        }
      };

      console.log('Sending response:', {
        clientsCount: paginatedClients.length,
        pagination: response.pagination
      });

      res.status(200).json(response);
    } catch (error) {
      console.error('Get clients error:', error);
      res.status(500).json({ 
        message: error.message || 'Failed to retrieve clients' 
      });
    }
  }

  // Get client by ID
  async getClientById(req, res) {
    try {
      const { clientId } = req.params;
      const client = await clientService.getClientById(req.user, clientId);
      
      res.status(200).json({
        message: 'Client retrieved successfully',
        client
      });
    } catch (error) {
      console.error('Get client by ID error:', error);
      res.status(404).json({ 
        message: error.message || 'Client not found' 
      });
    }
  }

  // Update client
  async updateClient(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ 
          message: 'Validation failed', 
          errors: errors.array() 
        });
      }

      const { clientId } = req.params;
      const client = await clientService.updateClient(req.user, clientId, req.body);
      
      res.status(200).json({
        message: 'Client updated successfully',
        client
      });
    } catch (error) {
      console.error('Update client error:', error);
      res.status(400).json({ 
        message: error.message || 'Failed to update client' 
      });
    }
  }

  // Delete client
  async deleteClient(req, res) {
    try {
      const { clientId } = req.params;
      await clientService.deleteClient(req.user, clientId);
      
      res.status(200).json({
        message: 'Client deleted successfully'
      });
    } catch (error) {
      console.error('Delete client error:', error);
      res.status(400).json({ 
        message: error.message || 'Failed to delete client' 
      });
    }
  }

  
 // Get client statistics
async getClientStats(req, res) {
  try {
    const stats = await clientService.getClientStats(req.user);
    console.log('Client stats from service:', stats);
    
    res.status(200).json({
      message: 'Client statistics retrieved successfully',
      data: {
        totalClients: stats.totalClients,
        activeClients: stats.activeClients,
        newThisMonth: stats.newThisMonth,
        stats: stats.clientsByType || stats.stats
      }
    });
  } catch (error) {
    console.error('Get client stats error:', error);
    res.status(500).json({ 
      message: error.message || 'Failed to get client statistics' 
    });
  }
}
// Add these methods to your ClientController class (clientController.js backend)

// Toggle client status
async toggleClientStatus(req, res) {
  try {
    const { clientId } = req.params;
    const client = await clientService.toggleClientStatus(req.user, clientId);
    
    res.status(200).json({
      message: `Client ${client.isActive ? 'activated' : 'deactivated'} successfully`,
      client
    });
  } catch (error) {
    console.error('Toggle client status error:', error);
    res.status(400).json({ 
      message: error.message || 'Failed to toggle client status' 
    });
  }
}

// Get client details
async getClientDetails(req, res) {
  try {
    const { clientId } = req.params;
    const client = await clientService.getClientDetails(req.user, clientId);
    
    res.status(200).json({
      message: 'Client details retrieved successfully',
      client
    });
  } catch (error) {
    console.error('Get client details error:', error);
    res.status(404).json({ 
      message: error.message || 'Client not found' 
    });
  }
}

// Get clients by status
// async getClientsByStatus(req, res) {
//   try {
//     const { status } = req.query; // 'active' or 'inactive'
//     const { type, search } = req.query;
    
//     const isActive = status !== 'inactive';
//     const filters = {};
//     if (type) filters.type = type;
//     if (search) filters.search = search;

//     const clients = await clientService.getClientsByStatus(req.user, isActive, filters);
    
//     res.status(200).json({
//       message: 'Clients retrieved successfully',
//       clients,
//       status: isActive ? 'active' : 'inactive'
//     });
//   } catch (error) {
//     console.error('Get clients by status error:', error);
//     res.status(500).json({ 
//       message: error.message || 'Failed to retrieve clients' 
//     });
//   }
// }
}

export default new ClientController();