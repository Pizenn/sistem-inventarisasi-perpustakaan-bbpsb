import { Router } from 'express';
import { verifyToken } from '../../middlewares/auth.middleware.js';
import { uploadSingleImage } from '../../middlewares/upload.middleware.js';
import {
  getStats,
  getBooks,
  getBookTemplates,
  checkQrCode,
  verifyExistingBook,
  registerAndScanBook,
  updateBook,
} from './book.controller.js';

const router = Router();
router.use(verifyToken);

router.get('/stats', getStats);
router.get('/templates', getBookTemplates);
router.get('/', getBooks);
router.post('/check-qr', checkQrCode);
router.post('/scan-verify', uploadSingleImage('image'), verifyExistingBook);
router.post('/scan-register', uploadSingleImage('image'), registerAndScanBook);
router.patch('/:id', uploadSingleImage('image'), updateBook);
router.put('/:id', uploadSingleImage('image'), updateBook);

export default router;