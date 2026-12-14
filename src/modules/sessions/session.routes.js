import { Router } from 'express';
import { verifyToken, checkRole } from '../../middlewares/auth.middleware.js';
import {
  getAllSessions,
  getActiveSessions,
  createSession,
  joinSession,
  closeSession,
} from './session.controller.js';

const router = Router();
router.use(verifyToken);

router.get('/active', getActiveSessions);
router.post('/join', joinSession);

router.get('/', checkRole(['SUPER_ADMIN', 'ADMIN']), getAllSessions);
router.post('/', checkRole(['SUPER_ADMIN', 'ADMIN']), createSession);
router.patch('/:id/close', checkRole(['SUPER_ADMIN', 'ADMIN']), closeSession);

export default router;