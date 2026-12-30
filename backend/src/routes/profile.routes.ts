import { Router } from 'express';
import {
  changePasswordController,
  getProfileAttendancesController,
  getProfileSummaryController,
  updateProfileController,
} from '../controllers/profile.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { uploadAvatar } from '../middlewares/upload.middleware';

const router = Router();

router.use(authMiddleware);

router.get('/summary', getProfileSummaryController);
router.get('/attendances', getProfileAttendancesController);
router.patch('/', uploadAvatar.single('avatar'), updateProfileController);
router.patch('/password', changePasswordController);

export default router;
