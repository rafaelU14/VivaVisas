const DEFAULT_SERVICE_LABEL = 'Cita';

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

// SCRUM-109 + SCRUM-110: syncs one appointment after it is committed and persists the result.
// Never throws: a calendar failure must not corrupt or roll back the local appointment.
export function makeSyncAppointmentToCalendar({ appointmentRepository, calendarGateway, logger = console }) {
  return async function syncAppointmentToCalendar(appointmentId) {
    try {
      const appointment = await appointmentRepository.findAppointmentById(appointmentId);
      if (!appointment) {
        logger.error(`[calendar-sync] Cita ${appointmentId} no encontrada; no se sincroniza.`);
        return null;
      }

      const event = await calendarGateway.createEvent(mapAppointmentToCalendarEvent(appointment));

      await appointmentRepository.saveCalendarSyncResult({
        id: appointmentId,
        googleEventId: event.googleEventId,
        syncStatus: 'SYNCED',
      });
      return event.googleEventId;
    } catch (error) {
      logger.error(`[calendar-sync] Falló la sincronización de la cita ${appointmentId}: ${error.message}`);
      try {
        await appointmentRepository.saveCalendarSyncResult({
          id: appointmentId,
          googleEventId: null,
          syncStatus: 'FAILED',
        });
      } catch (persistError) {
        logger.error(`[calendar-sync] No se pudo registrar el fallo: ${persistError.message}`);
      }
      return null;
    }
  };
}
