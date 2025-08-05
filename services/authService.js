// services/authService.js
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

class AuthService {
  // Generate JWT token
  generateToken(userId) {
    return jwt.sign(
      { userId }, 
      process.env.JWT_SECRET, 
      { expiresIn: process.env.JWT_EXPIRE || '7d' }
    );
  }

  // Register new user (admin signup)
  async registerAdmin(userData) {
    const { companyName, userName, password } = userData;

    // Check if username already exists
    const existingUser = await User.findOne({ userName });
    if (existingUser) {
      throw new Error('Username already exists');
    }

    // Create admin user
    const user = new User({
      companyName,
      userName,
      password,
      role: 'admin',
      permissions: {
        canCreateBills: true,
        canCreateQuotations: true,
        canViewClients: true,
        canEditClients: true
      }
    });

    await user.save();
    
    const token = this.generateToken(user._id);
    
    return {
      token,
      user: {
        id: user._id,
        companyName: user.companyName,
        userName: user.userName,
        role: user.role,
        permissions: user.permissions
      }
    };
  }

  // Login user
  async login(userName, password) {
    const user = await User.findOne({ userName, isActive: true });
    
    if (!user || !(await user.comparePassword(password))) {
      throw new Error('Invalid credentials');
    }

    const token = this.generateToken(user._id);

    return {
      token,
      user: {
        id: user._id,
        companyName: user.companyName,
        userName: user.userName,
        role: user.role,
        permissions: user.permissions,
        adminId: user.adminId
      }
    };
  }

  // Add staff member
  async addStaff(adminId, staffData) {
    const admin = await User.findById(adminId);
    if (!admin || admin.role !== 'admin') {
      throw new Error('Only admins can add staff');
    }

    // Check staff limit (max 2)
    const currentStaffCount = await User.getStaffCount(adminId);
    if (currentStaffCount >= 2) {
      throw new Error('Maximum 2 staff members allowed per admin');
    }

    // Check if username exists
    const existingUser = await User.findOne({ userName: staffData.userName });
    if (existingUser) {
      throw new Error('Username already exists');
    }

    const staff = new User({
      companyName: admin.companyName,
      userName: staffData.userName,
      password: staffData.password,
      role: 'staff',
      adminId: adminId,
      permissions: staffData.permissions || {
        canCreateBills: false,
        canCreateQuotations: false,
        canViewClients: false,
        canEditClients: false
      }
    });

    await staff.save();

    return {
      id: staff._id,
      companyName: staff.companyName,
      userName: staff.userName,
      role: staff.role,
      permissions: staff.permissions,
      createdAt: staff.createdAt
    };
  }
}

export default new AuthService();