import { APPOINTMENT_STATUS, assertValidStatusTransition } from '../../../domain/appointments/appointmentStatus.js';
import { ForbiddenError, NotFoundError } from '../../../domain/errors/DomainError.js';
import { assertAppointmentRepositoryPort } from '../../ports/appointmentRepositoryPort.js';

export function makeCancelAppointment({ appointmentRepository, unitOfWork, onChanged }) {
  assertAppointmentRepositoryPort(appointmentRepository);

  return async function cancelAppointment({ id, motivo, actor, ip }) {
    const result = await unitOfWork.run(async (repo) => {
      const existing = await repo.findAppointmentForUpdate(id);
      if (!existing) {
        throw new NotFoundError('La cita indicada no existe.', 'id');
      }

      if (actor?.role === 'ADVISOR' && existing.advisorId !== actor.id) {
        throw new ForbiddenError('No tienes permiso para cancelar citas de otro asesor.');
      }

      assertValidStatusTransition(existing.status, APPOINTMENT_STATUS.CANCELED);

      const updated = await repo.updateStatus({
        id: existing.id,
        status: APPOINTMENT_STATUS.CANCELED,
        reason: motivo,
      });

      await repo.logAudit({
        userId: actor?.id ?? null,
        action: 'CANCEL_APPOINTMENT',
        entity: 'citas',
        entityId: existing.id,
        previousData: { status: existing.status },
        newData: { status: APPOINTMENT_STATUS.CANCELED, reason: motivo },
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
