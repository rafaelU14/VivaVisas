import { AppDataSource } from '../data-source.js';
import { APPOINTMENT_COLUMNS } from './appointmentRepository.js';
import { ACTIVE_APPOINTMENT_STATUSES, APPOINTMENT_STATUS } from '../../../domain/appointments/appointmentStatus.js';

export async function withTransaction(callback) {
  const queryRunner = AppDataSource.createQueryRunner();
  await queryRunner.connect();
  await queryRunner.startTransaction();

  try {
    const result = await callback(queryRunner);
    await queryRunner.commitTransaction();
    return result;
  } catch (error) {
    await queryRunner.rollbackTransaction();
    throw error;
  } finally {
    await queryRunner.release();
  }
}

export async function findAppointmentForUpdate(qr, id) {
  const rows = await qr.query(
    `SELECT ${APPOINTMENT_COLUMNS} FROM citas WHERE id = $1 FOR UPDATE`,
    [id]
  );
  return rows[0] || null;
}

export async function findOverlappingAppointments(qr, { advisorId, startTime, endTime, excludeId }) {
  return qr.query(
    `
    SELECT id
    FROM citas
    WHERE asesor_id = $1
      AND estado = ANY($2)
      AND id <> $3
      AND fecha_inicio < $5
      AND fecha_fin > $4
    `,
    [advisorId, ACTIVE_APPOINTMENT_STATUSES, excludeId, startTime, endTime]
  );
}

export async function updateAppointmentSchedule(qr, { id, startTime, endTime, motivo }) {
  // TypeORM devuelve [filas, cantidad] en UPDATE.
  const [rows] = await qr.query(
    `
    UPDATE citas
    SET fecha_inicio = $2,
        fecha_fin = $3,
        estado = $4,
        reprogramaciones = reprogramaciones + 1,
        motivo_cambio = $5,
        sync_status = 'PENDING',
        updated_at = now()
    WHERE id = $1
    RETURNING ${APPOINTMENT_COLUMNS}
    `,
    [id, startTime, endTime, APPOINTMENT_STATUS.RESCHEDULED, motivo]
  );
  return rows[0];
}

export async function updateAppointmentStatus(qr, { id, estado, motivo = null }) {
  // TypeORM devuelve [filas, cantidad] en UPDATE.
  const [rows] = await qr.query(
    `
    UPDATE citas
    SET estado = $2,
        motivo_cambio = COALESCE($3, motivo_cambio),
        sync_status = CASE WHEN $4::boolean THEN 'PENDING' ELSE sync_status END,
        updated_at = now()
    WHERE id = $1
    RETURNING ${APPOINTMENT_COLUMNS}
    `,
    [id, estado, motivo, estado === APPOINTMENT_STATUS.CANCELED]
  );
  return rows[0];
}

export async function insertAuditLog(qr, { userId, action, entityId, previousData, newData, ipAddress }) {
  await qr.query(
    `
    INSERT INTO audit_logs (usuario_id, accion, entidad, entidad_id, datos_anteriores, datos_nuevos, ip_origen)
    VALUES ($1, $2, 'CITA', $3, $4, $5, $6)
    `,
    [
      userId,
      action,
      entityId,
      JSON.stringify(previousData),
      JSON.stringify(newData),
      ipAddress ?? null,
    ]
  );
}