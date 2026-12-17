import { generateDailyTimeSlots } from '../../external/services/availabilityService.js';
import * as appointmentRepository from '../../database/repositories/appointmentRepository.js';

export async function getAvailability(req, res) {
  try {
    const { fecha, duracion, asesorId } = req.query;

    if (!fecha) {
      return res.status(400).json({
        error: 'El parámetro de consulta "fecha" es obligatorio.',
      });
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(fecha.trim())) {
      return res.status(400).json({
        error: 'El formato de fecha es inválido. Debe ser YYYY-MM-DD.',
      });
    }

    const [year, month, day] = fecha.split('-').map(Number);
    const parsedDate = new Date(year, month - 1, day);
    if (
      parsedDate.getFullYear() !== year ||
      parsedDate.getMonth() !== month - 1 ||
      parsedDate.getDate() !== day
    ) {
      return res.status(400).json({
        error: 'La fecha proporcionada no es una fecha válida en el calendario.',
      });
    }

    const parsedDuration = duracion ? Number(duracion) : 60;
    const existingAppointments = await appointmentRepository.getAppointmentsByDate(fecha, asesorId);

    const availableSlots = generateDailyTimeSlots({
      dateString: fecha,
      slotDuration: isNaN(parsedDuration) ? 60 : parsedDuration,
      existingAppointments,
      currentTime: new Date(),
    });

    return res.status(200).json({
      fecha,
      total_disponibles: availableSlots.length,
      slots: availableSlots,
    });
  } catch (error) {
    console.error('Error in getAvailability:', error);
    return res.status(500).json({
      error: 'Error interno del servidor al consultar disponibilidad.',
    });
  }
}

export async function createAppointment(req, res, next) {
  try {
    const data = req.body;

    if (!(await appointmentRepository.clientExists(data.clientId))) {
      return res.status(404).json({
        error: 'El cliente indicado no existe o está inactivo.',
        field: 'clientId',
      });
    }

    if (!(await appointmentRepository.advisorExists(data.advisorId))) {
      return res.status(404).json({
        error: 'El asesor indicado no existe o está inactivo.',
        field: 'advisorId',
      });
    }

    const appointment = await appointmentRepository.createAppointment(data);
    return res.status(201).json(appointment);
  } catch (error) {
    next(error);
  }
}

export async function getAppointments(req, res, next) {
  try {
    const { advisorId, clientId, status, from, to, limit, page } = req.query;

    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
    const parsedPage = Math.max(parseInt(page, 10) || 1, 1);

    const appointments = await appointmentRepository.findAppointments({
      advisorId: advisorId ? Number(advisorId) : undefined,
      clientId: clientId ? Number(clientId) : undefined,
      status: status || undefined,
      from: from || undefined,
      to: to || undefined,
      limit: parsedLimit,
      offset: (parsedPage - 1) * parsedLimit,
    });

    return res.status(200).json({
      page: parsedPage,
      limit: parsedLimit,
      data: appointments,
    });
  } catch (error) {
    next(error);
  }
}

export async function getAppointmentById(req, res, next) {
  try {
    const id = Number(req.params.id);
    const appointment = await appointmentRepository.findAppointmentById(id);

    if (!appointment) {
      return res.status(404).json({ error: 'La cita indicada no existe.' });
    }

    return res.status(200).json(appointment);
  } catch (error) {
    next(error);
  }
}