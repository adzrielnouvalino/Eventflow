import { Router } from 'express';
import adminRoutes from './admin.routes';
import attendanceRoutes from './attendance.routes';
import authRoutes from './auth.routes';
import bookmarkRoutes from './bookmark.routes';
import eventRoutes from './event.routes';
import profileRoutes from './profile.routes';
import registrationRoutes from './registration.routes';

const router = Router();

router.use('/auth', authRoutes);
router.use('/events', eventRoutes);
router.use('/registrations', registrationRoutes);
router.use('/attendances', attendanceRoutes);
router.use('/admin', adminRoutes);
router.use('/profile', profileRoutes);
router.use('/bookmarks', bookmarkRoutes);

export default router;
