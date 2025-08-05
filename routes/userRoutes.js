// routes/userRoutes.js
import express from 'express';
import { body, param } from 'express-validator';
import userController from '../controllers/userController.js';
import { auth, isAdmin } from '../middleware/auth.js';

const router = express.Router();

// Validation schemas
const staffValidation = [
  body('userName')
    .notEmpty()
    .withMessage('Username is required')
    .isLength({ min: 3, max: 20 })
    .withMessage('Username must be between 3 and 20 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores')
    .trim(),
  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long'),
  body('permissions.canCreateBills')
    .optional()
    .isBoolean()
    .withMessage('canCreateBills must be a boolean'),
  body('permissions.canCreateQuotations')
    .optional()
    .isBoolean()
    .withMessage('canCreateQuotations must be a boolean'),
  body('permissions.canViewClients')
    .optional()
    .isBoolean()
    .withMessage('canViewClients must be a boolean'),
  body('permissions.canEditClients')
    .optional()
    .isBoolean()
    .withMessage('canEditClients must be a boolean')
];

const permissionsValidation = [
  body('permissions.canCreateBills')
    .isBoolean()
    .withMessage('canCreateBills must be a boolean'),
  body('permissions.canCreateQuotations')
    .isBoolean()
    .withMessage('canCreateQuotations must be a boolean'),
  body('permissions.canViewClients')
    .isBoolean()
    .withMessage('canViewClients must be a boolean'),
  body('permissions.canEditClients')
    .isBoolean()
    .withMessage('canEditClients must be a boolean')
];

const paramValidation = [
  param('staffId').isMongoId().withMessage('Valid staff ID is required')
];

// Routes
// POST /api/users/staff - Add staff member (Admin only)
router.post('/staff', 
  auth, 
  isAdmin,
  staffValidation,
  userController.addStaff
);

// GET /api/users/staff - Get all staff members (Admin only)
router.get('/staff', 
  auth, 
  isAdmin,
  userController.getStaff
);

// PUT /api/users/staff/:staffId/permissions - Update staff permissions (Admin only)
router.put('/staff/:staffId/permissions', 
  auth, 
  isAdmin,
  paramValidation,
  permissionsValidation,
  userController.updateStaffPermissions
);

// DELETE /api/users/staff/:staffId - Deactivate staff member (Admin only)
router.delete('/staff/:staffId', 
  auth, 
  isAdmin,
  paramValidation,
  userController.deactivateStaff
);

// GET /api/users/dashboard-stats - Get user dashboard statistics
router.get('/dashboard-stats', 
  auth,
  userController.getDashboardStats
);

export default router;