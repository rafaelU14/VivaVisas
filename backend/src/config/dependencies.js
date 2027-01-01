import { AppDataSource } from '../infrastructure/database/data-source.js';
import * as appointmentRepository from '../infrastructure/database/repositories/appointmentRepository.js';
import * as appointmentLifecycleRepository from '../infrastructure/database/repositories/appointmentLifecycleRepository.js';
import { makeCreateAppointment } from '../application/useCases/appointments/createAppointment.js';
import { makeRescheduleAppointment } from '../application/useCases/appointments/rescheduleAppointment.js';
import { makeCancelAppointment } from '../application/useCases/appointments/cancelAppointment.js';
import { makeGetAvailability } from '../application/useCases/appointments/getAvailability.js';
import { makeSyncAppointmentToCalendar } from '../application/useCases/appointments/syncAppointmentToCalendar.js';
import { googleCalendarGateway } from '../infrastructure/external/gateways/googleCalendarGateway.js';

const unifiedAppointmentRepository = {
  ...appointmentRepository,
  updateSchedule: ({ id, startTime, endTime, reason }) =>
    appointmentLifecycleRepository.updateAppointmentSchedule(AppDataSource, {
      id,
      startTime,
      endTime,
      motivo: reason,
    }),
  updateStatus: ({ id, status, reason }) =>
    appointmentLifecycleRepository.updateAppointmentStatus(AppDataSource, {
      id,
      estado: status,
      motivo: reason,
    }),
  logAudit: (entry) => appointmentLifecycleRepository.insertAuditLog(AppDataSource, entry),
};

function makeTransactionalRepository(qr) {
  return {
    ...unifiedAppointmentRepository,
    findAppointmentForUpdate: (id) => appointmentLifecycleRepository.findAppointmentForUpdate(qr, id),
    updateSchedule: ({ id, startTime, endTime, reason }) =>
      appointmentLifecycleRepository.updateAppointmentSchedule(qr, {
        id,
        startTime,
        endTime,
        motivo: reason,
      }),
    updateStatus: ({ id, status, reason }) =>
      appointmentLifecycleRepository.updateAppointmentStatus(qr, {
        id,
        estado: status,
        motivo: reason,
      }),
    logAudit: (entry) => appointmentLifecycleRepository.insertAuditLog(qr, entry),
  };
}

const unitOfWork = {
  run: (work) =>
    appointmentLifecycleRepository.withTransaction((qr) => work(makeTransactionalRepository(qr))),
};

export const syncAppointmentToCalendar = makeSyncAppointmentToCalendar({
  appointmentRepository: unifiedAppointmentRepository,
  calendarGateway: googleCalendarGateway,
});

export const createAppointmentUseCase = makeCreateAppointment({
  appointmentRepository: unifiedAppointmentRepository,
  onCreated: (appointmentId) => syncAppointmentToCalendar(appointmentId),
});

export const rescheduleAppointmentUseCase = makeRescheduleAppointment({
  appointmentRepository: unifiedAppointmentRepository,
  unitOfWork,
  onChanged: (appointmentId) => syncAppointmentToCalendar(appointmentId),
});

export const cancelAppointmentUseCase = makeCancelAppointment({
  appointmentRepository: unifiedAppointmentRepository,
  unitOfWork,
  onChanged: (appointmentId) => syncAppointmentToCalendar(appointmentId),
});

export const getAvailabilityUseCase = makeGetAvailability({
  appointmentRepository: unifiedAppointmentRepository,
});