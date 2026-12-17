import * as lifecycleService from '../../external/services/appointmentLifecycleService.js';
import { HttpError } from '../utils/httpError.js';

function parseId(raw) {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function handleError(res, next, error) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({
      error: error.message,
      ...(error.field ? { field: error.field } : {}),
    });
  }
  return next(error);
}

export async function rescheduleAppointment(req, res, next) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'El identificador de la cita no es válido.' });
  }

  try {
    const updated = await lifecycleService.rescheduleAppointment({
      id,
      user: req.user,
      startTime: req.body.startTime,
      endTime: req.body.endTime,
      motivo: req.body.motivo,
      ipAddress: req.ip,
    });
    return res.status(200).json(updated);
  } catch (error) {
    return handleError(res, next, error);
  }
}

export async function cancelAppointment(req, res, next) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'El identificador de la cita no es válido.' });
  }

  try {
    const updated = await lifecycleService.cancelAppointment({
      id,
      user: req.user,
      motivo: req.body.motivo,
      ipAddress: req.ip,
    });
    return res.status(200).json(updated);
  } catch (error) {
    return handleError(res, next, error);
  }
}

export async function changeAppointmentStatus(req, res, next) {
  const id = parseId(req.params.id);
  if (!id) {
    return res.status(400).json({ error: 'El identificador de la cita no es válido.' });
  }

  try {
    const updated = await lifecycleService.changeAppointmentStatus({
      id,
      user: req.user,
      estado: req.body.estado,
      ipAddress: req.ip,
    });
    return res.status(200).json(updated);
  } catch (error) {
    return handleError(res, next, error);
  }
}