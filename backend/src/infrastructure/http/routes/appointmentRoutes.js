import { Router } from 'express';
import {
  getAvailability,
  createAppointment,
  getAppointments,
  getAppointmentById,
} from '../controllers/appointmentController.js';
import {
  rescheduleAppointment,
  cancelAppointment,
  changeAppointmentStatus,
} from '../controllers/appointmentLifecycleController.js';
import { verifyAuthToken } from '../middlewares/authMiddleware.js';
import { validateBody } from '../middlewares/schemaValidator.js';
import { createAppointmentSchema } from '../schemas/appointmentSchemas.js';
import {
  rescheduleAppointmentSchema,
  cancelAppointmentSchema,
  changeAppointmentStatusSchema,
} from '../schemas/appointmentLifecycleSchemas.js';

const router = Router();

router.use(verifyAuthToken);

router.get('/disponibilidad', getAvailability);
router.post('/', validateBody(createAppointmentSchema), createAppointment);
router.get('/', getAppointments);
router.get('/:id', getAppointmentById);
router.patch('/:id/reprogramar', validateBody(rescheduleAppointmentSchema), rescheduleAppointment);
router.patch('/:id/cancelar', validateBody(cancelAppointmentSchema), cancelAppointment);
router.patch('/:id/estado', validateBody(changeAppointmentStatusSchema), changeAppointmentStatus);

export default router;