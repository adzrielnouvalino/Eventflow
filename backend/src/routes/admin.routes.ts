import { Router } from 'express';
import { getAdminDashboardController } from '../controllers/admin.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';

const router = Router();

router.get('/dashboard', authMiddleware, requireRole('admin'), getAdminDashboardController);

export default router;
