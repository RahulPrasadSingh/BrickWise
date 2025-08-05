// controllers/financialController.js
import financialService from '../services/financialService.js';
import { validationResult } from 'express-validator';
import fs from 'fs';

class FinancialController {
  // Get all financial statements
  async getFinancialStatements(req, res) {
    try {
      const { clientId, paymentMode, startDate, endDate, search, page = 1, limit = 10 } = req.query;
      
      const filters = {};
      if (clientId) filters.clientId = clientId;
      if (paymentMode) filters.paymentMode = paymentMode;
      if (startDate) filters.startDate = startDate;
      if (endDate) filters.endDate = endDate;
      if (search) filters.search = search;

      const statements = await financialService.getFinancialStatements(req.user, filters);
      
      // Simple pagination
      const startIndex = (page - 1) * limit;
      const endIndex = page * limit;
      const paginatedStatements = statements.slice(startIndex, endIndex);

      const response = {
        message: 'Financial statements retrieved successfully',
        statements: paginatedStatements,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(statements.length / limit),
          totalStatements: statements.length,
          hasNext: endIndex < statements.length,
          hasPrev: startIndex > 0
        }
      };

      res.status(200).json(response);
    } catch (error) {
      console.error('Get financial statements error:', error);
      res.status(500).json({
        message: error.message || 'Failed to retrieve financial statements'
      });
    }
  }

  // Get financial statement by ID
  async getFinancialStatementById(req, res) {
    try {
      const { statementId } = req.params;
      const statement = await financialService.getFinancialStatementById(req.user, statementId);
      
      res.status(200).json({
        message: 'Financial statement retrieved successfully',
        statement
      });
    } catch (error) {
      console.error('Get financial statement by ID error:', error);
      res.status(404).json({
        message: error.message || 'Financial statement not found'
      });
    }
  }

  // Get financial statistics
  async getFinancialStats(req, res) {
    try {
      const { startDate, endDate } = req.query;
      
      const filters = {};
      if (startDate) filters.startDate = startDate;
      if (endDate) filters.endDate = endDate;

      const stats = await financialService.getFinancialStats(req.user, filters);
      
      res.status(200).json({
        message: 'Financial statistics retrieved successfully',
        stats
      });
    } catch (error) {
      console.error('Get financial stats error:', error);
      res.status(500).json({
        message: error.message || 'Failed to get financial statistics'
      });
    }
  }

  // Get client financial history
  async getClientFinancialHistory(req, res) {
    try {
      const { clientId } = req.params;
      const history = await financialService.getClientFinancialHistory(req.user, clientId);
      
      res.status(200).json({
        message: 'Client financial history retrieved successfully',
        ...history
      });
    } catch (error) {
      console.error('Get client financial history error:', error);
      res.status(404).json({
        message: error.message || 'Failed to retrieve client financial history'
      });
    }
  }

  // Update financial statement (limited updates)
  async updateFinancialStatement(req, res) {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          message: 'Validation failed',
          errors: errors.array()
        });
      }

      const { statementId } = req.params;
      const statement = await financialService.updateFinancialStatement(req.user, statementId, req.body);
      
      res.status(200).json({
        message: 'Financial statement updated successfully',
        statement
      });
    } catch (error) {
      console.error('Update financial statement error:', error);
      res.status(400).json({
        message: error.message || 'Failed to update financial statement'
      });
    }
  }

  // Download transaction record from financial statement
  async downloadTransactionRecord(req, res) {
    try {
      const { statementId } = req.params;
      const statement = await financialService.getFinancialStatementById(req.user, statementId);
      
      if (!statement.transactionRecord || !statement.transactionRecord.path) {
        return res.status(404).json({
          message: 'Transaction record not found'
        });
      }

      const filePath = statement.transactionRecord.path;
      
      if (!fs.existsSync(filePath)) {
        return res.status(404).json({
          message: 'File not found on server'
        });
      }

      res.download(filePath, statement.transactionRecord.originalName);
    } catch (error) {
      console.error('Download transaction record error:', error);
      res.status(500).json({
        message: error.message || 'Failed to download transaction record'
      });
    }
  }

  // Get revenue summary by date range
  async getRevenueSummary(req, res) {
    try {
      const { startDate, endDate, groupBy = 'month' } = req.query;
      
      if (!startDate || !endDate) {
        return res.status(400).json({
          message: 'Start date and end date are required'
        });
      }

      const stats = await financialService.getFinancialStats(req.user, { startDate, endDate });
      
      res.status(200).json({
        message: 'Revenue summary retrieved successfully',
        period: { startDate, endDate },
        summary: stats.summary,
        monthlyBreakdown: stats.monthlyRevenue
      });
    } catch (error) {
      console.error('Get revenue summary error:', error);
      res.status(500).json({
        message: error.message || 'Failed to get revenue summary'
      });
    }
  }

  // Get payment mode analysis
  async getPaymentModeAnalysis(req, res) {
    try {
      const { startDate, endDate } = req.query;
      
      const filters = {};
      if (startDate) filters.startDate = startDate;
      if (endDate) filters.endDate = endDate;

      const stats = await financialService.getFinancialStats(req.user, filters);
      
      const paymentModeData = [
        { mode: 'Cash', amount: stats.summary.cashPayments },
        { mode: 'Bank', amount: stats.summary.bankPayments },
        { mode: 'Cheque', amount: stats.summary.chequePayments },
        { mode: 'UPI', amount: stats.summary.upiPayments },
        { mode: 'Card', amount: stats.summary.cardPayments }
      ].filter(item => item.amount > 0);

      res.status(200).json({
        message: 'Payment mode analysis retrieved successfully',
        period: startDate && endDate ? { startDate, endDate } : 'All time',
        paymentModes: paymentModeData,
        totalRevenue: stats.summary.totalRevenue
      });
    } catch (error) {
      console.error('Get payment mode analysis error:', error);
      res.status(500).json({
        message: error.message || 'Failed to get payment mode analysis'
      });
    }
  }
}

export default new FinancialController();