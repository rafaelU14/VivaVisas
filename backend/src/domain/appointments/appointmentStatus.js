import { ConflictError, ValidationError } from '../errors/DomainError.js';

export const APPOINTMENT_STATUS = {
  SCHEDULED: 'PROGRAMADA',
  RESCHEDULED: 'REPROGRAMADA',
  COMPLETED: 'COMPLETADA',
  CANCELED: 'CANCELADA',
  NO_SHOW: 'NO_ASISTIO',
};

export const ACTIVE_APPOINTMENT_STATUSES = [
  APPOINTMENT_STATUS.SCHEDULED,
  APPOINTMENT_STATUS.RESCHEDULED,
];

const ALLOWED_TRANSITIONS = {
  [APPOINTMENT_STATUS.SCHEDULED]: [
    APPOINTMENT_STATUS.RESCHEDULED,
    APPOINTMENT_STATUS.COMPLETED,
    APPOINTMENT_STATUS.CANCELED,
    APPOINTMENT_STATUS.NO_SHOW,
  ],
  [APPOINTMENT_STATUS.RESCHEDULED]: [
    APPOINTMENT_STATUS.RESCHEDULED,
    APPOINTMENT_STATUS.COMPLETED,
    APPOINTMENT_STATUS.CANCELED,
    APPOINTMENT_STATUS.NO_SHOW,
  ],
  [APPOINTMENT_STATUS.COMPLETED]: [],
  [APPOINTMENT_STATUS.CANCELED]: [],
  [APPOINTMENT_STATUS.NO_SHOW]: [],
};

export function assertValidStatusTransition(currentStatus, targetStatus) {
  const allowed = ALLOWED_TRANSITIONS[currentStatus];
  if (!allowed) {
    throw new ValidationError(`Estado actual desconocido: ${currentStatus}`, 'status');
  }
  if (!allowed.includes(targetStatus)) {
    throw new ConflictError(
      `No se puede cambiar una cita en estado ${currentStatus} a ${targetStatus}.`,
      'status'
    );
  }
}

export function isActiveAppointmentStatus(status) {
  return ACTIVE_APPOINTMENT_STATUSES.includes(status);
}
