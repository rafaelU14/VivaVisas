import { Router } from 'express';
import {
  initiateGoogleAuth,
  handleGoogleCallback,
  createEventPoC,
  updateEventPoC,
  deleteEventPoC,
} from '../controllers/googleCalendarController.js';
import { verifyAuthToken } from '../middlewares/authMiddleware.js';

const router = Router();

router.get('/auth', verifyAuthToken, initiateGoogleAuth);
router.get('/callback', handleGoogleCallback);
router.post('/events', verifyAuthToken, createEventPoC);
router.patch('/events/:eventId', verifyAuthToken, updateEventPoC);
router.delete('/events/:eventId', verifyAuthToken, deleteEventPoC);

export default router;
