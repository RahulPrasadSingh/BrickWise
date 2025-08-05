// controllers/billController.js
import billService from '../services/billService.js';
import { validationResult } from 'express-validator';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = 'uploads/transaction-records';
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, `transaction-${uniqueSuffix}${path.extname(file.originalname)}`);
  }
});

const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|pdf/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);
    
    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Only JPEG, JPG, PNG, and PDF files are allowed'));
    }
  }
});

class BillController {
  // Create new bill
  async createBill(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          message: 'Validation failed',
          errors: errors.array()
        });
      }

      const bill = await billService.createBill(req.user, req.body);
      
      res.status(201).json({
        message: 'Bill created successfully',
        bill
      });
    } catch (error) {
      console.error('Create bill error:', error);
      res.status(400).json({
        message: error.message || 'Failed to create bill'
      });
    }
  }

  // Get all bills
  async getBills(req, res) {
    try {
      const { status, paymentStatus, clientId, createdBy, search, page = 1, limit = 10 } = req.query;
      
      const filters = {};
      if (status) filters.status = status;
      if (paymentStatus) filters.paymentStatus = paymentStatus;
      if (clientId) filters.clientId = clientId;
      if (createdBy) filters.createdBy = createdBy;
      if (search) filters.search = search;

      const bills = await billService.getBills(req.user, filters);
      
      // Simple pagination
      const startIndex = (page - 1) * limit;
      const endIndex = page * limit;
      const paginatedBills = bills.slice(startIndex, endIndex);

      const response = {
        message: 'Bills retrieved successfully',
        bills: paginatedBills,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(bills.length / limit),
          totalBills: bills.length,
          hasNext: endIndex < bills.length,
          hasPrev: startIndex > 0
        }
      };

      res.status(200).json(response);
    } catch (error) {
      console.error('Get bills error:', error);
      res.status(500).json({
        message: error.message || 'Failed to retrieve bills'
      });
    }
  }

  // Get bill by ID
  async getBillById(req, res) {
    try {
      const { billId } = req.params;
      const bill = await billService.getBillById(req.user, billId);
      
      res.status(200).json({
        message: 'Bill retrieved successfully',
        bill
      });
    } catch (error) {
      console.error('Get bill by ID error:', error);
      res.status(404).json({
        message: error.message || 'Bill not found'
      });
    }
  }

  // Update bill
  async updateBill(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          message: 'Validation failed',
          errors: errors.array()
        });
      }

      const { billId } = req.params;
      const bill = await billService.updateBill(req.user, billId, req.body);
      
      res.status(200).json({
        message: 'Bill updated successfully',
        bill
      });
    } catch (error) {
      console.error('Update bill error:', error);
      res.status(400).json({
        message: error.message || 'Failed to update bill'
      });
    }
  }

  // Approve bill (admin only)
  async approveBill(req, res) {
    try {
      const { billId } = req.params;
      const bill = await billService.approveBill(req.user, billId);
      
      res.status(200).json({
        message: 'Bill approved successfully',
        bill
      });
    } catch (error) {
      console.error('Approve bill error:', error);
      res.status(400).json({
        message: error.message || 'Failed to approve bill'
      });
    }
  }

  // Mark bill as paid (with file upload middleware)
  async markBillAsPaid(req, res) {
    // Use multer middleware for file upload
    upload.single('transactionRecord')(req, res, async (err) => {
      if (err) {
        return res.status(400).json({
          message: err.message || 'File upload failed'
        });
      }

      try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
          // Clean up uploaded file if validation fails
          if (req.file) {
            fs.unlinkSync(req.file.path);
          }
          return res.status(400).json({
            message: 'Validation failed',
            errors: errors.array()
          });
        }

        const { billId } = req.params;
        const paymentData = {
          paymentDate: req.body.paymentDate,
          paymentMode: req.body.paymentMode,
          remarks: req.body.remarks
        };

        // Add transaction record file info if uploaded
        if (req.file) {
          paymentData.transactionRecord = {
            filename: req.file.filename,
            originalName: req.file.originalname,
            mimetype: req.file.mimetype,
            size: req.file.size,
            path: req.file.path
          };
        }

        const bill = await billService.markBillAsPaid(req.user, billId, paymentData);
        
        res.status(200).json({
          message: 'Bill marked as paid successfully',
          bill
        });
      } catch (error) {
        // Clean up uploaded file if there's an error
        if (req.file) {
          fs.unlinkSync(req.file.path);
        }
        
        console.error('Mark bill as paid error:', error);
        res.status(400).json({
          message: error.message || 'Failed to mark bill as paid'
        });
      }
    });
  }

  // Get pending approvals (admin only)
  async getPendingApprovals(req, res) {
    try {
      const bills = await billService.getPendingApprovals(req.user);
      
      res.status(200).json({
        message: 'Pending approvals retrieved successfully',
        bills,
        count: bills.length
      });
    } catch (error) {
      console.error('Get pending approvals error:', error);
      res.status(403).json({
        message: error.message || 'Failed to retrieve pending approvals'
      });
    }
  }

  // Get client bills
  async getClientBills(req, res) {
    try {
      const { clientId } = req.params;
      const bills = await billService.getClientBills(req.user, clientId);
      
      res.status(200).json({
        message: 'Client bills retrieved successfully',
        bills
      });
    } catch (error) {
      console.error('Get client bills error:', error);
      res.status(404).json({
        message: error.message || 'Failed to retrieve client bills'
      });
    }
  }

  // Get bill statistics
  async getBillStats(req, res) {
    try {
      const stats = await billService.getBillStats(req.user);
      
      res.status(200).json({
        message: 'Bill statistics retrieved successfully',
        stats
      });
    } catch (error) {
      console.error('Get bill stats error:', error);
      res.status(500).json({
        message: error.message || 'Failed to get bill statistics'
      });
    }
  }

  // Delete bill
  async deleteBill(req, res) {
    try {
      const { billId } = req.params;
      await billService.deleteBill(req.user, billId);
      
      res.status(200).json({
        message: 'Bill deleted successfully'
      });
    } catch (error) {
      console.error('Delete bill error:', error);
      res.status(400).json({
        message: error.message || 'Failed to delete bill'
      });
    }
  }

  // Download transaction record
  async downloadTransactionRecord(req, res) {
    try {
      const { billId } = req.params;
      const bill = await billService.getBillById(req.user, billId);
      
      if (!bill.paymentDetails || !bill.paymentDetails.transactionRecord) {
        return res.status(404).json({
          message: 'Transaction record not found'
        });
      }

      const filePath = bill.paymentDetails.transactionRecord.path;
      
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({
          message: 'File not found on server'
        });
      }

      res.download(filePath, bill.paymentDetails.transactionRecord.originalName);
    } catch (error) {
      console.error('Download transaction record error:', error);
      res.status(500).json({
        message: error.message || 'Failed to download transaction record'
      });
    }
  }

  // Get bills by status (helper method)
  async getBillsByStatus(req, res) {
    try {
      const { status } = req.params;
      const { page = 1, limit = 10 } = req.query;
      
      const bills = await billService.getBills(req.user, { status });
      
      // Simple pagination
      const startIndex = (page - 1) * limit;
      const endIndex = page * limit;
      const paginatedBills = bills.slice(startIndex, endIndex);

      res.status(200).json({
        message: `${status} bills retrieved successfully`,
        bills: paginatedBills,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(bills.length / limit),
          totalBills: bills.length,
          hasNext: endIndex < bills.length,
          hasPrev: startIndex > 0
        }
      });
    } catch (error) {
      console.error('Get bills by status error:', error);
      res.status(500).json({
        message: error.message || 'Failed to retrieve bills'
      });
    }
  }
}

export default new BillController();