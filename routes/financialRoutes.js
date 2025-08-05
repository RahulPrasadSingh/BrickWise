// routes/financialRoutes.js
import express from 'express';
import { body, param, query } from 'express-validator';
import financialController from '../controllers/financialController.js';
import { auth, checkPermission, isAdmin } from '../middleware/auth.js';

const router = express.Router();

// Validation schemas
const updateFinancialStatementValidation = [
  body('remarks').optional().trim()
  // Only remarks can be updated based on the service implementation
];

const paramValidation = [
  param('statementId').isMongoId().withMessage('Valid statement ID is required'),
  param('clientId').isMongoId().withMessage('Valid client ID is required')
];

const queryValidation = [
  query('clientId').optional().isMongoId().withMessage('Valid client ID is required'),
  query('paymentMode').optional().isIn(['cash', 'bank', 'cheque', 'upi', 'card']).withMessage('Invalid payment mode'),
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  query('search').optional().trim(),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100')
];

const dateRangeValidation = [
  query('startDate').notEmpty().withMessage('Start date is required').isISO8601().withMessage('Valid start date is required'),
  query('endDate').notEmpty().withMessage('End date is required').isISO8601().withMessage('Valid end date is required')
];

// Routes

// GET /api/financial - Get all financial statements with filters and pagination
router.get('/',
  auth,
  checkPermission('canViewFinancials'),
  queryValidation,
  financialController.getFinancialStatements
);

// GET /api/financial/stats - Get financial statistics
router.get('/stats',
  auth,
  checkPermission('canViewFinancials'),
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  financialController.getFinancialStats
);

// GET /api/financial/revenue-summary - Get revenue summary by date range
router.get('/revenue-summary',
  auth,
  checkPermission('canViewFinancials'),
  dateRangeValidation,
  financialController.getRevenueSummary
);

// GET /api/financial/payment-mode-analysis - Get payment mode analysis
router.get('/payment-mode-analysis',
  auth,
  checkPermission('canViewFinancials'),
  query('startDate').optional().isISO8601().withMessage('Valid start date is required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date is required'),
  financialController.getPaymentModeAnalysis
);

// GET /api/financial/client/:clientId/history - Get client financial history
router.get('/client/:clientId/history',
  auth,
  checkPermission('canViewClients'),
  param('clientId').isMongoId().withMessage('Valid client ID is required'),
  financialController.getClientFinancialHistory
);

// GET /api/financial/:statementId - Get financial statement by ID
router.get('/:statementId',
  auth,
  checkPermission('canViewFinancials'),
  param('statementId').isMongoId().withMessage('Valid statement ID is required'),
  financialController.getFinancialStatementById
);

// PUT /api/financial/:statementId - Update financial statement (only remarks allowed)
router.put('/:statementId',
  auth,
  isAdmin, // Only admins can update financial statements
  param('statementId').isMongoId().withMessage('Valid statement ID is required'),
  updateFinancialStatementValidation,
  financialController.updateFinancialStatement
);

// GET /api/financial/:statementId/transaction-record - Download transaction record
router.get('/:statementId/transaction-record',
  auth,
  checkPermission('canViewFinancials'),
  param('statementId').isMongoId().withMessage('Valid statement ID is required'),
  financialController.downloadTransactionRecord
);

export default router;