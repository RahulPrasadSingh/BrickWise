// controllers/authController.js
import authService from '../services/authService.js';
import { validationResult } from 'express-validator';

class AuthController {
  // Admin signup
  async signup(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ 
          message: 'Validation failed', 
          errors: errors.array() 
        });
      }

      const result = await authService.registerAdmin(req.body);
      
      res.status(201).json({
        message: 'Admin registered successfully',
        ...result
      });
    } catch (error) {
      res.status(400).json({ 
        message: error.message || 'Signup failed' 
      });
    }
  }

  // User login
  async login(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ 
          message: 'Validation failed', 
          errors: errors.array() 
        });
      }

      const { userName, password } = req.body;
      const result = await authService.login(userName, password);
      
      res.status(200).json({
        message: 'Login successful',
        ...result
      });
    } catch (error) {
      res.status(401).json({ 
        message: error.message || 'Login failed' 
      });
    }
  }

  // Get current user profile
  async getProfile(req, res) {
    try {
      res.status(200).json({
        user: {
          id: req.user._id,
          companyName: req.user.companyName,
          userName: req.user.userName,
          role: req.user.role,
          permissions: req.user.permissions,
          adminId: req.user.adminId,
          createdAt: req.user.createdAt
        }
      });
    } catch (error) {
      res.status(500).json({ message: 'Failed to get profile' });
    }
  }

  // Verify token
  async verifyToken(req, res) {
    try {
      res.status(200).json({ 
        message: 'Token is valid',
        valid: true,
        user: {
          id: req.user._id,
          userName: req.user.userName,
          role: req.user.role
        }
      });
    } catch (error) {
      res.status(500).json({ message: 'Token verification failed' });
    }
  }
}

export default new AuthController();