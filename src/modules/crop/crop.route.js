import { Router } from 'express';
import { verifyToken } from '../../middlewares/verifyToken.js';
import { verifyAdmin } from '../../middlewares/roles.js';
import { getCrops, patchCrop, postCrop, removeCrop } from './crop.controller.js';

const router = Router();

router.get('/crops', getCrops);
router.post('/crops', verifyToken, verifyAdmin, postCrop);
router.patch('/crops/:id', verifyToken, verifyAdmin, patchCrop);
router.delete('/crops/:id', verifyToken, verifyAdmin, removeCrop);

export default router;
