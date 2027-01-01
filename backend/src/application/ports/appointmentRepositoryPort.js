export const APPOINTMENT_REPOSITORY_METHODS = [
  'clientExists',
  'advisorExists',
  'createAppointment',
  'findAppointments',
  'findAppointmentById',
  'getAppointmentsByDate',
  'updateSchedule',
  'updateStatus',
  'logAudit',
];

export function assertAppointmentRepositoryPort(repository) {
  for (const method of APPOINTMENT_REPOSITORY_METHODS) {
    if (!repository || typeof repository[method] !== 'function') {
      throw new Error(`Invalid appointmentRepository port: missing ${method}()`);
    }
  }
  return repository;
}
