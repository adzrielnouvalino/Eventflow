import { Router } from 'express';
import {
  approveRegistrationController,
  cancelRegistrationController,
  createRegistrationController,
  exportRegistrationsCsvController,
  getMyRegistrationsController,
  getPaymentProofController,
  listAdminRegistrationsController,
  rejectRegistrationController,
  uploadPaymentProofController,
} from '../controllers/registration.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';
import { uploadProof } from '../middlewares/upload.middleware';

const router = Router();

// Participant endpoints
router.post('/', authMiddleware, requireRole('participant'), createRegistrationController);
router.get('/my', authMiddleware, requireRole('participant'), getMyRegistrationsController);
router.post(
  '/:id/payment-proof',
  authMiddleware,
  requireRole('participant'),
  uploadProof.single('payment_proof'),
  uploadPaymentProofController
);
router.post('/:id/cancel', authMiddleware, requireRole('participant'), cancelRegistrationController);

// Protected file access (Admin atau pemilik pendaftaran)
router.get('/:id/payment-proof', authMiddleware, getPaymentProofController);

// Admin endpoints (statis /export didaftarkan sebelum route dinamis /:id/...)
router.get('/export', authMiddleware, requireRole('admin'), exportRegistrationsCsvController);
router.get('/', authMiddleware, requireRole('admin'), listAdminRegistrationsController);
router.patch('/:id/approve', authMiddleware, requireRole('admin'), approveRegistrationController);
router.patch('/:id/reject', authMiddleware, requireRole('admin'), rejectRegistrationController);

export default router;
