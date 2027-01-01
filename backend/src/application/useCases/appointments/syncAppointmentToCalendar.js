const DEFAULT_SERVICE_LABEL = 'Cita';
const isEventGone = (error) => [404, 410].includes(Number(error.response?.status ?? error.code));
import { assertPort } from "../../ports/appointmentRepositoryPort.js";

export function mapAppointmentToCalendarEvent(appointment) {
  const clientName = appointment.clientName || 'Cliente sin nombre';
  const lines = [
    `Cliente: ${clientName}`,
    `Servicio: ${appointment.service}`,
    `Modalidad: ${appointment.modality}`,
    `Solicitantes: ${appointment.applicantsCount}`,
  ];
  if (appointment.estimatedFee !== null && appointment.estimatedFee !== undefined) {
    lines.push(`Tarifa estimada: ${appointment.estimatedFee}`);
  }
  if (appointment.notes) {
    lines.push(`Notas: ${appointment.notes}`);
  }
  lines.push(`ID de cita: ${appointment.id}`);

  return {
    summary: `${appointment.service || DEFAULT_SERVICE_LABEL} - ${clientName}`,
    description: lines.join('\n'),
    startTime: new Date(appointment.startTime).toISOString(),
    endTime: new Date(appointment.endTime).toISOString(),
    location: appointment.locationOrLink || undefined,
  };
}

// Never throws: a calendar failure must not corrupt or roll back the local appointment.
export function makeSyncAppointmentToCalendar({ appointmentRepository, calendarGateway, logger = console }) {
  assertPort(appointmentRepository, ['findAppointmentById', 'saveCalendarSyncResult']);
  return async function syncAppointmentToCalendar(appointmentId) {
    let currentEventId = null;

    const save = (googleEventId, syncStatus) =>
      appointmentRepository.saveCalendarSyncResult({ id: appointmentId, googleEventId, syncStatus });

    try {
      const appointment = await appointmentRepository.findAppointmentById(appointmentId);
      if (!appointment) {
        logger.error(`[calendar-sync] Cita ${appointmentId} no encontrada; no se sincroniza.`);
        return null;
      }
      currentEventId = appointment.googleEventId ?? null;

      if (appointment.status === 'CANCELADA') {
        if (!currentEventId) {
          await save(null, 'SYNCED');
          return null;
        }
        try {
          await calendarGateway.deleteEvent(currentEventId);
        } catch (error) {
          if (!isEventGone(error)) throw error;
        }
        await save(null, 'SYNCED');
        return null;
      }

      const payload = mapAppointmentToCalendarEvent(appointment);
      const event = currentEventId
        ? await calendarGateway.updateEvent(currentEventId, payload)
        : await calendarGateway.createEvent(payload);

      await save(event.googleEventId, 'SYNCED');
      return event.googleEventId;
    } catch (error) {
      logger.error(`[calendar-sync] Falló la sincronización de la cita ${appointmentId}: ${error.message}`);
      try {
        // Keep the existing event id so a later sync can still find the event.
        await save(currentEventId, 'FAILED');
      } catch (persistError) {
        logger.error(`[calendar-sync] No se pudo registrar el fallo: ${persistError.message}`);
      }
      return null;
    }
  };
}
