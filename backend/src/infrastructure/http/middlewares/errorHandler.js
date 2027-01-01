import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../../domain/errors/DomainError.js';

export function errorHandler(err, req, res, next) {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido.' });
  }
  if (err instanceof ValidationError) {
    return res.status(400).json({ error: err.message, field: err.field });
  }
  if (err instanceof ForbiddenError) {
    return res.status(403).json({ error: err.message });
  }
  if (err instanceof NotFoundError) {
    return res.status(404).json({ error: err.message, field: err.field });
  }
  if (err.code === '23P01') {
    return res.status(409).json({
      error: 'El horario seleccionado se superpone con otra cita activa del asesor.',
      field: 'startTime',
    });
  }
  if (err instanceof ConflictError || err.code === '23505') {
    return res.status(409).json({
      error: err.message || 'Violacion de unicidad: ya existe un registro con esos datos.',
      field: err.field ?? null,
    });
  }

  console.error('Unhandled application error:', err);
  return res.status(500).json({
    error: 'Error interno del servidor. La operacion no pudo ser completada.',
  });
}