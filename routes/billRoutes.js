// routes/billRoutes.js
import express from 'express';
import { body, param, query } from 'express-validator';
import billController from '../controllers/billController.js';
import { auth, checkPermission, isAdmin } from '../middleware/auth.js';

const router = express.Router();

// Validation schemas
const billItemValidation = [
  body('items').isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.description').notEmpty().withMessage('Item description is required').trim(),
  body('items.*.unit').notEmpty().withMessage('Item unit is required').trim(),
  body('items.*.rate').isFloat({ min: 0 }).withMessage('Rate must be a positive number'),
  body('items.*.quantity').isFloat({ min: 0 }).withMessage('Quantity must be a positive number')
];

const createBillValidation = [
  body('clientId').isMongoId().withMessage('Valid client ID is required'),
  body('projectTitle').notEmpty().withMessage('Project title is required').trim(),
  body('action').optional().isIn(['save_draft', 'publish', 'send_for_approval']).withMessage('Invalid action'),
  body('remarks').optional().trim(),
  ...billItemValidation
];

const updateBillValidation = [
  body('clientId').optional().isMongoId().withMessage('Valid client ID is required'),
  body('projectTitle').optional().notEmpty().withMessage('Project title cannot be empty').trim(),
  body('action').optional().isIn(['save_draft', 'publish', 'send_for_approval']).withMessage('Invalid action'),
  body('remarks').optional().trim(),
  body('items').optional().isArray({ min: 1 }).withMessage('At least one item is required'),
  body('items.*.description').optional().notEmpty().withMessage('Item description is required').trim(),
  body('items.*.unit').optional().notEmpty().withMessage('Item unit is required').trim(),
  body('items.*.rate').optional().isFloat({ min: 0 }).withMessage('Rate must be a positive number'),
  body('items.*.quantity').optional().isFloat({ min: 0 }).withMessage('Quantity must be a positive number')
];

const paymentValidation = [
  body('paymentDate').isISO8601().withMessage('Valid payment date is required'),
  body('paymentMode').isIn(['cash', 'bank', 'cheque', 'upi', 'card']).withMessage('Invalid payment mode'),
  body('remarks').optional().trim()
];

const paramValidation = [
  param('billId').isMongoId().withMessage('Valid bill ID is required'),
  param('clientId').isMongoId().withMessage('Valid client ID is required')
];

const queryValidation = [
  query('status').optional().isIn(['draft', 'pending_approval', 'approved', 'published', 'paid']).withMessage('Invalid status'),
  query('paymentStatus').optional().isIn(['paid', 'unpaid']).withMessage('Invalid payment status'),
  query('clientId').optional().isMongoId().withMessage('Valid client ID is required'),
  query('createdBy').optional().isMongoId().withMessage('Valid creator ID is required'),
  query('search').optional().trim(),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
];

// Routes

// POST /api/bills - Create new bill
router.post('/',
  auth,
  checkPermission('canCreateBills'),
  createBillValidation,
  billController.createBill
);

// GET /api/bills - Get all bills with filters and pagination
router.get('/',
  auth,
  checkPermission('canCreateBills'), // Users who can create bills can also view them
  queryValidation,
  billController.getBills
);

// GET /api/bills/stats - Get bill statistics
router.get('/stats',
  auth,
  checkPermission('canCreateBills'),
  billController.getBillStats
);

// GET /api/bills/pending-approvals - Get bills pending approval (admin only)
router.get('/pending-approvals',
  auth,
  isAdmin,
  billController.getPendingApprovals
);

// GET /api/bills/status/:status - Get bills by status
router.get('/status/:status',
  auth,
  checkPermission('canCreateBills'),
  param('status').isIn(['draft', 'pending_approval', 'approved', 'published', 'paid']).withMessage('Invalid status'),
  billController.getBillsByStatus
);

// GET /api/bills/client/:clientId - Get bills for a specific client
router.get('/client/:clientId',
  auth,
  checkPermission('canViewClients'),
  param('clientId').isMongoId().withMessage('Valid client ID is required'),
  billController.getClientBills
);

// GET /api/bills/:billId - Get bill by ID
router.get('/:billId',
  auth,
  checkPermission('canCreateBills'),
  param('billId').isMongoId().withMessage('Valid bill ID is required'),
  billController.getBillById
);

// PUT /api/bills/:billId - Update bill
router.put('/:billId',
  auth,
  checkPermission('canCreateBills'),
  param('billId').isMongoId().withMessage('Valid bill ID is required'),
  updateBillValidation,
  billController.updateBill
);

// POST /api/bills/:billId/approve - Approve bill (admin only)
router.post('/:billId/approve',
  auth,
  isAdmin,
  param('billId').isMongoId().withMessage('Valid bill ID is required'),
  billController.approveBill
);

// POST /api/bills/:billId/mark-paid - Mark bill as paid
router.post('/:billId/mark-paid',
  auth,
  checkPermission('canCreateBills'),
  param('billId').isMongoId().withMessage('Valid bill ID is required'),
  paymentValidation,
  billController.markBillAsPaid
);

// GET /api/bills/:billId/transaction-record - Download transaction record
router.get('/:billId/transaction-record',
  auth,
  checkPermission('canCreateBills'),
  param('billId').isMongoId().withMessage('Valid bill ID is required'),
  billController.downloadTransactionRecord
);

// DELETE /api/bills/:billId - Delete bill (only drafts)
router.delete('/:billId',
  auth,
  checkPermission('canCreateBills'),
  param('billId').isMongoId().withMessage('Valid bill ID is required'),
  billController.deleteBill
);

export default router;