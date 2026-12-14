import { Router } from 'express';
import { verifyToken, checkRole } from '../../middlewares/auth.middleware.js';
import { getUsers, createUser, deleteUser } from './user.controller.js';

const router = Router();
router.use(verifyToken, checkRole(['SUPER_ADMIN', 'ADMIN']));

router.get('/', getUsers);
router.post('/', createUser);
router.delete('/:id', deleteUser);

export default router;