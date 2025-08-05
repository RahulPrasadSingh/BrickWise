// controllers/userController.js
import authService from '../services/authService.js';
import User from '../models/User.js';
import { validationResult } from 'express-validator';

class UserController {
  // Add staff member (Admin only)
  async addStaff(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ 
          message: 'Validation failed', 
          errors: errors.array() 
        });
      }

      const staff = await authService.addStaff(req.user._id, req.body);
      
      res.status(201).json({
        message: 'Staff member added successfully',
        staff
      });
    } catch (error) {
      res.status(400).json({ 
        message: error.message || 'Failed to add staff' 
      });
    }
  }

  // Get all staff members (Admin only)
  async getStaff(req, res) {
    try {
      const staff = await User.find({ 
        adminId: req.user._id, 
        role: 'staff',
        isActive: true 
      }).select('-password').sort({ createdAt: -1 });

      res.status(200).json({
        message: 'Staff retrieved successfully',
        staff,
        count: staff.length
      });
    } catch (error) {
      res.status(500).json({ message: 'Failed to retrieve staff' });
    }
  }

  // Update staff permissions (Admin only)
  async updateStaffPermissions(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ 
          message: 'Validation failed', 
          errors: errors.array() 
        });
      }

      const { staffId } = req.params;
      const { permissions } = req.body;

      const staff = await User.findOneAndUpdate(
        { 
          _id: staffId, 
          adminId: req.user._id, 
          role: 'staff',
          isActive: true 
        },
        { permissions },
        { new: true, runValidators: true }
      ).select('-password');

      if (!staff) {
        return res.status(404).json({ message: 'Staff member not found' });
      }

      res.status(200).json({
        message: 'Staff permissions updated successfully',
        staff
      });
    } catch (error) {
      res.status(400).json({ 
        message: error.message || 'Failed to update permissions' 
      });
    }
  }

  // Deactivate staff member (Admin only)
  async deactivateStaff(req, res) {
    try {
      const { staffId } = req.params;

      const staff = await User.findOneAndUpdate(
        { 
          _id: staffId, 
          adminId: req.user._id, 
          role: 'staff' 
        },
        { isActive: false },
        { new: true }
      ).select('-password');

      if (!staff) {
        return res.status(404).json({ message: 'Staff member not found' });
      }

      res.status(200).json({
        message: 'Staff member deactivated successfully',
        staff
      });
    } catch (error) {
      res.status(400).json({ 
        message: error.message || 'Failed to deactivate staff' 
      });
    }
  }

  // Get user dashboard stats
  async getDashboardStats(req, res) {
    try {
      let stats = {};

      if (req.user.role === 'admin') {
        const staffCount = await User.getStaffCount(req.user._id);
        stats = {
          staffCount,
          maxStaffAllowed: 2,
          canAddMoreStaff: staffCount < 2
        };
      }

      res.status(200).json({
        message: 'Dashboard stats retrieved successfully',
        stats
      });
    } catch (error) {
      res.status(500).json({ message: 'Failed to get dashboard stats' });
    }
  }
}

export default new UserController();