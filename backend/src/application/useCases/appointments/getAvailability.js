import { ValidationError } from '../../../domain/errors/DomainError.js';
import {
  generateDailyTimeSlots,
  validateDuration,
} from '../../../domain/rules/availabilityRules.js';
import { assertAppointmentRepositoryPort } from '../../ports/appointmentRepositoryPort.js';

export function makeGetAvailability({ appointmentRepository, clock = () => new Date() }) {
  assertAppointmentRepositoryPort(appointmentRepository);

  return async function getAvailability({ fecha, duracion = 60, asesorId = null }) {
    if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(String(fecha).trim())) {
      throw new ValidationError('El formato de fecha es inválido. Debe ser YYYY-MM-DD.', 'fecha');
    }

    const [year, month, day] = fecha.split('-').map(Number);
    const parsedDate = new Date(year, month - 1, day);
    if (
      parsedDate.getFullYear() !== year ||
      parsedDate.getMonth() !== month - 1 ||
      parsedDate.getDate() !== day
    ) {
      throw new ValidationError('La fecha proporcionada no es válida en el calendario.', 'fecha');
    }

    const duracionValidada = validateDuration(duracion);

    const existingAppointments = await appointmentRepository.getAppointmentsByDate(fecha, asesorId);
    const slots = generateDailyTimeSlots({
      dateString: fecha,
      slotDuration: duracionValidada,
      existingAppointments,
      currentTime: clock(),
    });

    return {
      fecha,
      total_disponibles: slots.length,
      slots,
    };
  };
}