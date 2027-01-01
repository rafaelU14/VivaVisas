import { ConflictError, NotFoundError } from '../../../domain/errors/DomainError.js';
import {
  validateAppointmentConflict,
  validateDuration,
} from '../../../domain/rules/availabilityRules.js';
import { assertPort } from '../../ports/appointmentRepositoryPort.js';

export function makeCreateAppointment({ appointmentRepository, onCreated }) {
  assertPort(appointmentRepository, ['clientExists', 'advisorExists', 'getAppointmentsByDate', 'createAppointment']);

  return async function createAppointment(data) {
    const duracionMinutos = (new Date(data.endTime) - new Date(data.startTime)) / 60000;
    validateDuration(duracionMinutos);

    if (!(await appointmentRepository.clientExists(data.clientId))) {
      throw new NotFoundError('El cliente indicado no existe o está inactivo.', 'clientId');
    }

    if (!(await appointmentRepository.advisorExists(data.advisorId))) {
      throw new NotFoundError('El asesor indicado no existe o está inactivo.', 'advisorId');
    }

    const dateString = new Date(data.startTime).toISOString().split('T')[0];
    const existingAppointments = await appointmentRepository.getAppointmentsByDate(
      dateString,
      data.advisorId
    );

    const conflict = validateAppointmentConflict({
      start: data.startTime,
      end: data.endTime,
      existingAppointments,
      advisorId: data.advisorId,
    });

    if (conflict.hasConflict) {
      throw new ConflictError(
        'El horario seleccionado se superpone con otra cita activa del asesor.',
        'startTime'
      );
    }

    const created = await appointmentRepository.createAppointment(data);

    if (typeof onCreated === 'function' && created?.id) {
      Promise.resolve()
        .then(() => onCreated(created.id))
        .catch(() => {});
    }

    return created;
  };
}