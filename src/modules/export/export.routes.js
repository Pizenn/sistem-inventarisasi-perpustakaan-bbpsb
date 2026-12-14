import { Router } from 'express';
import { verifyToken, checkRole } from '../../middlewares/auth.middleware.js';
import { exportBooksToExcel } from './export.controller.js';

const router = Router();
router.get('/excel', verifyToken, checkRole(['SUPER_ADMIN', 'ADMIN']), exportBooksToExcel);

export default router;