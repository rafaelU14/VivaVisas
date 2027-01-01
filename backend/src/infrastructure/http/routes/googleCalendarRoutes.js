import { Router } from 'express';
import {
  initiateGoogleAuth,
  handleGoogleCallback,
  createEventPoC,
  updateEventPoC,
  deleteEventPoC,
} from '../controllers/googleCalendarController.js';
import { verifyAuthToken, requireRoles } from '../middlewares/authMiddleware.js';

const router = Router();
const adminOnly = [verifyAuthToken, requireRoles('ADMIN')];

router.get('/auth', ...adminOnly, initiateGoogleAuth);

router.get('/callback', handleGoogleCallback);
router.post('/events', ...adminOnly, createEventPoC);
router.patch('/events/:eventId', ...adminOnly, updateEventPoC);
router.delete('/events/:eventId', ...adminOnly, deleteEventPoC);

export default router;