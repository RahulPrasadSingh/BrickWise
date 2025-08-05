// routes/clientRoutes.js
import express from 'express';
import { body, param, query } from 'express-validator';
import clientController from '../controllers/clientController.js';
import { auth, checkPermission } from '../middleware/auth.js';

const router = express.Router();

// Validation schemas
const clientValidation = [
  body('name').notEmpty().withMessage('Name is required').trim(),
  body('type').isIn(['Hotel', 'School', 'Builder', 'Individual', 'Other']).withMessage('Type must be one of: Hotel, School, Builder, Individual, Other'),
  body('phone').notEmpty().withMessage('Phone is required').trim(),
  body('email').optional().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('address').notEmpty().withMessage('Address is required').trim()
];

const clientUpdateValidation = [
  body('name').optional().notEmpty().withMessage('Name cannot be empty').trim(),
  body('type').optional().isIn(['Hotel', 'School', 'Builder', 'Individual', 'Other']).withMessage('Type must be one of: Hotel, School, Builder, Individual, Other'),
  body('phone').optional().notEmpty().withMessage('Phone cannot be empty').trim(),
  body('email').optional().isEmail().withMessage('Valid email is required').normalizeEmail(),
  body('address').optional().notEmpty().withMessage('Address cannot be empty').trim(),
  body('isActive').optional().isBoolean().withMessage('isActive must be a boolean')
];

const paramValidation = [
  param('clientId').isMongoId().withMessage('Valid client ID is required')
];

const queryValidation = [
  query('type').optional().isIn(['Hotel', 'School', 'Builder', 'Individual', 'Other']).withMessage('Type must be one of: Hotel, School, Builder, Individual, Other'),
  query('search').optional().trim(),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  query('status').optional().isIn(['active', 'inactive', 'all']).withMessage('Status must be active, inactive, or all') // ADD THIS LINE
];
// Routes
// POST /api/clients - Add new client
router.post('/', 
  auth, 
  checkPermission('canEditClients'),
  clientValidation,
  clientController.addClient
);

// GET /api/clients - Get all clients with filters and pagination
router.get('/',
  auth,
  checkPermission('canViewClients'),
  queryValidation, // This will now validate the 'status' query param
  clientController.getClients
);

// GET /api/clients/stats - Get client statistics
router.get('/stats', 
  auth, 
  checkPermission('canViewClients'),
  clientController.getClientStats
);

// GET /api/clients/:clientId - Get client by ID
router.get('/:clientId', 
  auth, 
  checkPermission('canViewClients'),
  paramValidation,
  clientController.getClientById
);

// PUT /api/clients/:clientId - Update client
router.put('/:clientId', 
  auth, 
  checkPermission('canEditClients'),
  paramValidation,
  clientUpdateValidation,
  clientController.updateClient
);

// DELETE /api/clients/:clientId - Delete client (soft delete)
router.delete('/:clientId', 
  auth, 
  checkPermission('canEditClients'),
  paramValidation,
  clientController.deleteClient
);

export default router;