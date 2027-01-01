import {
  createAppointmentUseCase,
  getAvailabilityUseCase,
} from '../../../config/dependencies.js';
import * as appointmentRepository from '../../database/repositories/appointmentRepository.js';
import { ForbiddenError } from '../../../domain/errors/DomainError.js';

const ADVISOR_ROLE = 'ADVISOR';

function isAdvisor(user) {
  return user?.role === ADVISOR_ROLE;
}

export async function getAvailability(req, res, next) {
  try {
    const { fecha, duracion, asesorId } = req.query;
    const result = await getAvailabilityUseCase({
      fecha,
      duracion: duracion !== undefined ? Number(duracion) : 60,
      asesorId: asesorId ? Number(asesorId) : null,
    });
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function createAppointment(req, res, next) {
  try {
    const data = { ...req.body };

    if (isAdvisor(req.user)) {
      if (data.advisorId !== undefined && Number(data.advisorId) !== req.user.id) {
        throw new ForbiddenError('No puedes crear citas para otro asesor.', 'advisorId');
      }
      data.advisorId = req.user.id;
    }

    const appointment = await createAppointmentUseCase(data);
    return res.status(201).json(appointment);
  } catch (error) {
    return next(error);
  }
}

export async function getAppointments(req, res, next) {
  try {
    const { advisorId, clientId, status, from, to, limit, page } = req.query;

    const parsedLimit = Math.min(Math.max(parseInt(limit, 10) || 50, 1), 100);
    const parsedPage = Math.max(parseInt(page, 10) || 1, 1);

    let scopedAdvisorId = advisorId ? Number(advisorId) : undefined;

    if (isAdvisor(req.user)) {
      if (scopedAdvisorId !== undefined && scopedAdvisorId !== req.user.id) {
        throw new ForbiddenError('No puedes consultar citas de otro asesor.', 'advisorId');
      }
      scopedAdvisorId = req.user.id;
    }

    const appointments = await appointmentRepository.findAppointments({
      advisorId: scopedAdvisorId,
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

    if (isAdvisor(req.user) && appointment.advisorId !== req.user.id) {
      throw new ForbiddenError('No tienes permiso para ver citas de otro asesor.', 'id');
    }

    return res.status(200).json(appointment);
  } catch (error) {
    next(error);
  }
}