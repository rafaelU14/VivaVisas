import { APPOINTMENT_STATUS, assertValidStatusTransition } from '../../../domain/appointments/appointmentStatus.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../../domain/errors/DomainError.js';
import { validateAppointmentConflict } from '../../../domain/rules/availabilityRules.js';
import { assertPort } from '../../ports/appointmentRepositoryPort.js';

export function makeRescheduleAppointment({ unitOfWork, onChanged }) {

  return async function rescheduleAppointment({ id, startTime, endTime, motivo, actor, ip }) {
    const result = await unitOfWork.run(async (repo) => {
      assertPort(repo, ['findAppointmentForUpdate', 'getAppointmentsByDate', 'updateSchedule', 'logAudit'])
      const existing = await repo.findAppointmentForUpdate(id);
      if (!existing) {
        throw new NotFoundError('La cita indicada no existe.', 'id');
      }

      if (actor?.role === 'ADVISOR' && existing.advisorId !== actor.id) {
        throw new ForbiddenError('No tienes permiso para modificar citas de otro asesor.');
      }

      assertValidStatusTransition(existing.status, APPOINTMENT_STATUS.RESCHEDULED);

      const dateString = new Date(startTime).toISOString().split('T')[0];
      const dayAppointments = await repo.getAppointmentsByDate(
        dateString,
        existing.advisorId
      );

      const conflict = validateAppointmentConflict({
        start: startTime,
        end: endTime,
        existingAppointments: dayAppointments,
        excludeAppointmentId: existing.id,
        advisorId: existing.advisorId,
      });

      if (conflict.hasConflict) {
        throw new ConflictError(
          'El nuevo horario se superpone con otra cita activa del asesor.',
          'startTime'
        );
      }

      const updated = await repo.updateSchedule({
        id: existing.id,
        startTime,
        endTime,
        reason: motivo,
        status: APPOINTMENT_STATUS.RESCHEDULED,
      });

      await repo.logAudit({
        userId: actor?.id ?? null,
        action: 'RESCHEDULE_APPOINTMENT',
        entity: 'citas',
        entityId: existing.id,
        previousData: { startTime: existing.startTime, endTime: existing.endTime, status: existing.status },
        newData: { startTime, endTime, status: APPOINTMENT_STATUS.RESCHEDULED, reason: motivo },
        ipAddress: ip ?? null,
      });

      return updated;
    }); 

  if (typeof onChanged === 'function') {
    Promise.resolve()
      .then(() => onChanged(id))
      .catch((error) => console.error(`[calendar-sync] Cita ${id}: ${error.message}`));
  }

  return result;
  };
}
