import { Router } from 'express';
import {
  addBookmarkController,
  listBookmarksController,
  removeBookmarkController,
} from '../controllers/bookmark.controller';
import { authMiddleware } from '../middlewares/auth.middleware';

const router = Router();

router.use(authMiddleware);

router.get('/', listBookmarksController);
router.post('/:eventId', addBookmarkController);
router.delete('/:eventId', removeBookmarkController);

export default router;
