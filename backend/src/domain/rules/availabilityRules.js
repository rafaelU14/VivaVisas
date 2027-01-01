import { ValidationError } from '../errors/DomainError.js';
import { isActiveAppointmentStatus } from '../appointments/appointmentStatus.js';

export const DEFAULT_WORK_CONFIG = {
  startHour: 9,
  startMinute: 0,
  endHour: 17,
  endMinute: 0,
  defaultDurationMinutes: 60,
  minDurationMinutes: 15,
  maxDurationMinutes: 480,
  workingDays: [1, 2, 3, 4, 5],
};

function formatTimeString(date) {
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export function isOverlapping(slotStart, slotEnd, apptStart, apptEnd) {
  return slotStart < apptEnd && slotEnd > apptStart;
}

export function validateDuration(durationMinutes, config = DEFAULT_WORK_CONFIG) {
  const parsed = Number(durationMinutes);
  if (
    !Number.isInteger(parsed) ||
    parsed < config.minDurationMinutes ||
    parsed > config.maxDurationMinutes
  ) {
    throw new ValidationError(
      `La duración debe ser un entero entre ${config.minDurationMinutes} y ${config.maxDurationMinutes} minutos.`,
      'duracion'
    );
  }
  return parsed;
}

export function validateAppointmentConflict({
  start,
  end,
  existingAppointments = [],
  excludeAppointmentId = null,
  advisorId = null,
}) {
  const candidateStart = new Date(start);
  const candidateEnd = new Date(end);

  if (isNaN(candidateStart.getTime()) || isNaN(candidateEnd.getTime())) {
    throw new ValidationError('La fecha de inicio o fin es inválida.');
  }

  if (candidateStart >= candidateEnd) {
    return { hasConflict: true, reason: 'INVALID_INTERVAL' };
  }

  const conflictingAppointment = existingAppointments.find((appt) => {
    if (excludeAppointmentId && (appt.id === excludeAppointmentId || appt._id === excludeAppointmentId)) {
      return false;
    }

    if (advisorId && appt.advisorId && appt.advisorId !== advisorId) {
      return false;
    }

    const status = appt.status || appt.estado;
    if (!isActiveAppointmentStatus(status)) {
      return false;
    }

    const apptStart = new Date(appt.start || appt.startTime || appt.hora_inicio || appt.fecha_inicio);
    const apptEnd = new Date(appt.end || appt.endTime || appt.hora_fin || appt.fecha_fin);

    return isOverlapping(candidateStart, candidateEnd, apptStart, apptEnd);
  });

  if (conflictingAppointment) {
    return {
      hasConflict: true,
      reason: 'OVERLAPPING_APPOINTMENT',
      conflictingAppointmentId: conflictingAppointment.id || conflictingAppointment._id,
    };
  }

  return { hasConflict: false, reason: null };
}

export function generateDailyTimeSlots({
  dateString,
  slotDuration = DEFAULT_WORK_CONFIG.defaultDurationMinutes,
  existingAppointments = [],
  currentTime = new Date(),
  workConfig = DEFAULT_WORK_CONFIG,
}) {
  const duration = validateDuration(slotDuration, workConfig);

  const [year, month, day] = dateString.split('-').map(Number);
  const targetDate = new Date(year, month - 1, day);
  if (!workConfig.workingDays.includes(targetDate.getDay())) {
    return [];
  }

  const workStart = new Date(year, month - 1, day, workConfig.startHour, workConfig.startMinute, 0, 0);
  const workEnd = new Date(year, month - 1, day, workConfig.endHour, workConfig.endMinute, 0, 0);

  const slots = [];
  let cursor = new Date(workStart.getTime());

  while (cursor.getTime() + duration * 60000 <= workEnd.getTime()) {
    const slotEnd = new Date(cursor.getTime() + duration * 60000);

    if (cursor > currentTime) {
      const conflict = validateAppointmentConflict({
        start: cursor,
        end: slotEnd,
        existingAppointments,
      });

      if (!conflict.hasConflict) {
        slots.push({
          hora_inicio: formatTimeString(cursor),
          hora_fin: formatTimeString(slotEnd),
          inicio: cursor.toISOString(),
          fin: slotEnd.toISOString(),
          duracion_minutos: duration,
        });
      }
    }

    cursor = new Date(cursor.getTime() + duration * 60000);
  }

  return slots;
}
