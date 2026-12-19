import * as appointmentRepository from '../infrastructure/database/repositories/appointmentRepository.js';
import * as appointmentLifecycleRepository from '../infrastructure/database/repositories/appointmentLifecycleRepository.js';
import { makeCreateAppointment } from '../application/useCases/appointments/createAppointment.js';
import { makeRescheduleAppointment } from '../application/useCases/appointments/rescheduleAppointment.js';
import { makeCancelAppointment } from '../application/useCases/appointments/cancelAppointment.js';
import { makeGetAvailability } from '../application/useCases/appointments/getAvailability.js';

const unifiedAppointmentRepository = {
  ...appointmentRepository,
  findAppointmentById: appointmentLifecycleRepository.findAppointmentById,
  updateSchedule: appointmentLifecycleRepository.updateAppointmentSchedule,
  updateStatus: appointmentLifecycleRepository.updateAppointmentStatus,
  logAudit: appointmentLifecycleRepository.insertAuditLog,
};

export const createAppointmentUseCase = makeCreateAppointment({
  appointmentRepository: unifiedAppointmentRepository,
});

export const rescheduleAppointmentUseCase = makeRescheduleAppointment({
  appointmentRepository: unifiedAppointmentRepository,
});

export const cancelAppointmentUseCase = makeCancelAppointment({
  appointmentRepository: unifiedAppointmentRepository,
});

export const getAvailabilityUseCase = makeGetAvailability({
  appointmentRepository: unifiedAppointmentRepository,
});
