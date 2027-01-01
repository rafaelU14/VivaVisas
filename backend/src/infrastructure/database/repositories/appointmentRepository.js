import { AppDataSource } from '../data-source.js';

export const APPOINTMENT_COLUMNS = `
  id,
  asesor_id AS "advisorId",
  cliente_id AS "clientId",
  servicio AS "service",
  modalidad AS "modality",
  ubicacion_enlace AS "locationOrLink",
  es_grupal AS "isGroup",
  cantidad_solicitantes AS "applicantsCount",
  fecha_inicio AS "startTime",
  fecha_fin AS "endTime",
  estado AS "status",
  tarifa_estimada AS "estimatedFee",
  notas AS "notes",
  reprogramaciones AS "rescheduleCount",
  motivo_cambio AS "changeReason",
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

const APPOINTMENT_WITH_CLIENT_COLUMNS = `
  ${APPOINTMENT_COLUMNS},
  google_event_id AS "googleEventId",
  sync_status AS "syncStatus",
  (
    SELECT cl.nombres || ' ' || cl.apellidos
    FROM clientes cl
    WHERE cl.id = citas.cliente_id
  ) AS "clientName"
`;

export async function getAppointmentsByDate(dateString, advisorId = null) {
  const query = `
    SELECT id, asesor_id as "advisorId", cliente_id as "clientId",
           fecha_inicio as "start", fecha_fin as "end", estado as "status"
    FROM citas
    WHERE DATE(fecha_inicio) = $1
    ${advisorId ? 'AND asesor_id = $2' : ''}
  `;

  const params = advisorId ? [dateString, advisorId] : [dateString];
  return AppDataSource.query(query, params);
}

export async function clientExists(clientId) {
  const rows = await AppDataSource.query(
    `SELECT id FROM clientes WHERE id = $1 AND activo = true`,
    [clientId]
  );
  return rows.length > 0;
}

export async function advisorExists(advisorId) {
  const rows = await AppDataSource.query(
    `SELECT id FROM usuarios WHERE id = $1 AND role IN ('ADVISOR', 'ADMIN') AND status = true`,
    [advisorId]
  );
  return rows.length > 0;
}

export async function createAppointment(data) {
  const rows = await AppDataSource.query(
    `
    INSERT INTO citas (
      asesor_id, cliente_id, servicio, modalidad, ubicacion_enlace,
      es_grupal, cantidad_solicitantes, fecha_inicio, fecha_fin,
      tarifa_estimada, notas
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    RETURNING ${APPOINTMENT_COLUMNS}
    `,
    [
      data.advisorId,
      data.clientId,
      data.service,
      data.modality ?? 'PRESENCIAL',
      data.locationOrLink ?? null,
      data.isGroup ?? false,
      data.applicantsCount ?? 1,
      data.startTime,
      data.endTime,
      data.estimatedFee ?? null,
      data.notes ?? null,
    ]
  );
  return rows[0];
}

export async function findAppointments({ advisorId, clientId, status, from, to, limit = 50, offset = 0 }) {
  const conditions = [];
  const params = [];

  if (advisorId) {
    params.push(advisorId);
    conditions.push(`asesor_id = $${params.length}`);
  }
  if (clientId) {
    params.push(clientId);
    conditions.push(`cliente_id = $${params.length}`);
  }
  if (status) {
    params.push(status);
    conditions.push(`estado = $${params.length}`);
  }
  if (from) {
    params.push(from);
    conditions.push(`fecha_inicio >= $${params.length}`);
  }
  if (to) {
    params.push(to);
    conditions.push(`fecha_inicio < $${params.length}`);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  params.push(limit);
  const limitIdx = params.length;
  params.push(offset);
  const offsetIdx = params.length;

  return AppDataSource.query(
    `
    SELECT ${APPOINTMENT_WITH_CLIENT_COLUMNS}
    FROM citas
    ${where}
    ORDER BY fecha_inicio ASC
    LIMIT $${limitIdx} OFFSET $${offsetIdx}
    `,
    params
  );
}

export async function findAppointmentById(id) {
  const rows = await AppDataSource.query(
    `SELECT ${APPOINTMENT_WITH_CLIENT_COLUMNS} FROM citas WHERE id = $1`,
    [id]
  );
  return rows[0] || null;
}
export async function saveCalendarSyncResult({ id, googleEventId, syncStatus }) {
  await AppDataSource.query(
    `UPDATE citas SET google_event_id = $2, sync_status = $3, updated_at = NOW() WHERE id = $1`,
    [id, googleEventId, syncStatus]
  );
}
