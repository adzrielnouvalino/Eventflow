import { Router } from 'express';
import {
  createEventController,
  deleteEventController,
  getEventBySlugController,
  listAdminEventsController,
  listPublicEventsController,
  updateEventController,
  updateEventStatusController,
} from '../controllers/event.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { requireRole } from '../middlewares/role.middleware';
import { uploadBanner } from '../middlewares/upload.middleware';

const router = Router();

// Endpoint publik katalog event `open`
router.get('/', listPublicEventsController);

// Endpoint admin list seluruh event (harus didaftarkan sebelum `/:slug`)
router.get('/admin/all', authMiddleware, requireRole('admin'), listAdminEventsController);

// Endpoint publik detail event berdasarkan slug
router.get('/:slug', getEventBySlugController);

// Endpoint CRUD khusus Admin (termasuk upload banner JPG/PNG/WEBP maks. 2 MB)
router.post(
  '/',
  authMiddleware,
  requireRole('admin'),
  uploadBanner.single('banner'),
  createEventController
);

router.put(
  '/:id',
  authMiddleware,
  requireRole('admin'),
  uploadBanner.single('banner'),
  updateEventController
);

router.patch(
  '/:id/status',
  authMiddleware,
  requireRole('admin'),
  updateEventStatusController
);

router.delete('/:id', authMiddleware, requireRole('admin'), deleteEventController);

export default router;
