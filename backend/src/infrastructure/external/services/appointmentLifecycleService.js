import * as repo from '../../database/repositories/appointmentLifecycleRepository.js';
import { HttpError } from '../../http/utils/httpError.js';
import { APPOINTMENT_STATUS, isActiveAppointmentStatus } from '../../../domain/appointments/appointmentStatus.js';

function snapshot(appointment) {
  return {
    startTime: appointment.startTime,
    endTime: appointment.endTime,
    status: appointment.status,
    rescheduleCount: appointment.rescheduleCount,
    changeReason: appointment.changeReason,
  };
}

async function loadAccessibleAppointment(qr, id, user) {
  const appointment = await repo.findAppointmentForUpdate(qr, id);

  if (!appointment) {
    throw new HttpError(404, 'La cita indicada no existe.');
  }

  if (user.role !== 'ADMIN' && appointment.advisorId !== user.id) {
    throw new HttpError(403, 'No puedes modificar una cita asignada a otro asesor.');
  }

  return appointment;
}

function assertModifiable(appointment) {
  if (!isActiveAppointmentStatus(appointment.status)) {
    throw new HttpError(
      409,
      `La cita está en estado ${appointment.status} y ya no puede modificarse.`
    );
  }
}

export function rescheduleAppointment({ id, user, startTime, endTime, motivo, ipAddress }) {
  return repo.withTransaction(async (qr) => {
    const current = await loadAccessibleAppointment(qr, id, user);
    assertModifiable(current);

    const overlaps = await repo.findOverlappingAppointments(qr, {
      advisorId: current.advisorId,
      startTime,
      endTime,
      excludeId: id,
    });

    if (overlaps.length > 0) {
      throw new HttpError(409, 'El nuevo horario se cruza con otra cita activa del asesor.');
    }

    const updated = await repo.updateAppointmentSchedule(qr, { id, startTime, endTime, motivo });

    await repo.insertAuditLog(qr, {
      userId: user.id,
      action: 'REPROGRAMAR',
      entityId: id,
      previousData: snapshot(current),
      newData: snapshot(updated),
      ipAddress,
    });

    return updated;
  });
}

export function cancelAppointment({ id, user, motivo, ipAddress }) {
  return repo.withTransaction(async (qr) => {
    const current = await loadAccessibleAppointment(qr, id, user);
    assertModifiable(current);

    const updated = await repo.updateAppointmentStatus(qr, {
      id,
      estado: APPOINTMENT_STATUS.CANCELED,
      motivo,
    });

    await repo.insertAuditLog(qr, {
      userId: user.id,
      action: 'CANCELAR',
      entityId: id,
      previousData: snapshot(current),
      newData: snapshot(updated),
      ipAddress,
    });

    return updated;
  });
}

export function changeAppointmentStatus({ id, user, estado, ipAddress }) {
  return repo.withTransaction(async (qr) => {
    const current = await loadAccessibleAppointment(qr, id, user);
    assertModifiable(current);

    const updated = await repo.updateAppointmentStatus(qr, { id, estado });

    await repo.insertAuditLog(qr, {
      userId: user.id,
      action: 'CAMBIAR_ESTADO',
      entityId: id,
      previousData: snapshot(current),
      newData: snapshot(updated),
      ipAddress,
    });

    return updated;
  });
}