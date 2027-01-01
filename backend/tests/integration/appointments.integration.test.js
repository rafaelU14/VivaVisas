import dotenv from 'dotenv';
import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { startTestServer } from '../helpers/testServer.js';

dotenv.config();

vi.mock('../../src/infrastructure/external/services/googleCalendarService.js', () => ({
  createCalendarEvent: vi.fn(async () => ({ googleEventId: `test_${Math.random().toString(36).slice(2)}` })),
  updateCalendarEvent: vi.fn(async (eventId) => ({ googleEventId: eventId })),
  deleteCalendarEvent: vi.fn(async (eventId) => ({ deleted: true, googleEventId: eventId })),
  getGoogleAuthUrl: vi.fn(),
  exchangeCodeForTokens: vi.fn(),
}));

const TEST_URL = process.env.TEST_DATABASE_URL;
const databaseHost = (url) => (url ? new URL(url).host.replace('-pooler', '') : null);

if (TEST_URL && databaseHost(TEST_URL) === databaseHost(process.env.DATABASE_URL)) {
  throw new Error('TEST_DATABASE_URL apunta a la misma base que DATABASE_URL. Usa la rama de pruebas.');
}

describe.skipIf(!TEST_URL)('Appointments against PostgreSQL', { timeout: 30000 }, () => {
  const run = Date.now();
  let db;
  let server;
  let advisor;
  let otherAdvisor;
  let clientId;

  const slot = (day, hour) => ({
    startTime: `2099-03-${day}T${hour}:00:00.000Z`,
    endTime: `2099-03-${day}T${hour}:45:00.000Z`,
  });

  const book = (day, hour, user = advisor) =>
    server.request('POST', '/api/citas', {
      token: user.token,
      body: { clientId, advisorId: user.id, service: 'Integration test', ...slot(day, hour) },
    });

  const findRow = async (id) => (await db.query('SELECT * FROM citas WHERE id = $1', [id]))[0];

  // The calendar sync runs after the response, so wait for it before asserting.
  const waitForSync = (id) =>
    vi.waitFor(async () => expect((await findRow(id)).sync_status).toBe('SYNCED'), { timeout: 10000, interval: 200 });

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_URL;
    process.env.JWT_SECRET = 'integration-test-secret';

    const { default: app } = await import('../../src/infrastructure/http/app.js');
    const { AppDataSource } = await import('../../src/infrastructure/database/data-source.js');
    const { signToken } = await import('../../src/infrastructure/http/middlewares/authMiddleware.js');

    db = AppDataSource;
    await db.initialize();
    server = await startTestServer(app);

    const createAdvisor = async (label) => {
      const [row] = await db.query(
        `INSERT INTO usuarios (nombre, email, role, status) VALUES ($1, $2, 'ADVISOR', true) RETURNING id`,
        [`Test ${label}`, `${label}.${run}@integration.test`]
      );
      return { id: row.id, token: signToken({ id: row.id, role: 'ADVISOR' }) };
    };
    advisor = await createAdvisor('advisor');
    otherAdvisor = await createAdvisor('other');

    const [client] = await db.query(
      `INSERT INTO clientes (nombres, apellidos, telefono, email) VALUES ('Test', 'Client', '0999999999', $1) RETURNING id`,
      [`client.${run}@integration.test`]
    );
    clientId = client.id;
  }, 60000);

  afterAll(async () => {
    if (!db?.isInitialized) return;
    const advisorIds = [advisor?.id, otherAdvisor?.id].filter(Boolean);
    await db.query(
      `DELETE FROM audit_logs WHERE usuario_id = ANY($1)
         OR entidad_id IN (SELECT id FROM citas WHERE asesor_id = ANY($1))`,
      [advisorIds]
    );
    await db.query('DELETE FROM citas WHERE asesor_id = ANY($1)', [advisorIds]);
    if (clientId) await db.query('DELETE FROM clientes WHERE id = $1', [clientId]);
    await db.query('DELETE FROM usuarios WHERE id = ANY($1)', [advisorIds]);
    await server?.close();
    await db.destroy();
  }, 60000);

  it('creates, reschedules and cancels an appointment end to end', async () => {
    const created = await book('02', '15');
    expect(created.status).toBe(201);
    const { id } = created.body;
    await waitForSync(id);
    const eventId = (await findRow(id)).google_event_id;
    expect(eventId).toBeTruthy();

    const rescheduled = await server.request('PATCH', `/api/citas/${id}/reprogramar`, {
      token: advisor.token,
      body: { ...slot('03', '16'), motivo: 'Client request' },
    });
    expect(rescheduled.status).toBe(200);
    await waitForSync(id);
    let row = await findRow(id);
    expect(row.estado).toBe('REPROGRAMADA');
    expect(row.fecha_inicio.toISOString()).toBe(slot('03', '16').startTime);
    expect(row.google_event_id).toBe(eventId);

    const canceled = await server.request('PATCH', `/api/citas/${id}/cancelar`, {
      token: advisor.token,
      body: { motivo: 'Client canceled' },
    });
    expect(canceled.status).toBe(200);
    await waitForSync(id);
    row = await findRow(id);
    expect(row.estado).toBe('CANCELADA');
    expect(row.google_event_id).toBeNull();
  });

  it('rejects an overlapping slot with 409 and stores nothing', async () => {
    const first = await book('04', '15');
    expect(first.status).toBe(201);
    await waitForSync(first.body.id);

    const second = await book('04', '15');
    expect(second.status).toBe(409);

    const [{ total }] = await db.query(
      'SELECT COUNT(*)::int AS total FROM citas WHERE asesor_id = $1 AND fecha_inicio = $2',
      [advisor.id, slot('04', '15').startTime]
    );
    expect(total).toBe(1);
  });

  it('accepts only one of two simultaneous bookings for the same slot', async () => {
    const results = await Promise.all([book('05', '15'), book('05', '15')]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    await waitForSync(results.find((r) => r.status === 201).body.id);
  });

  it('rolls back a cancellation when the audit insert fails', async () => {
    const created = await book('06', '15');
    const { id } = created.body;
    await waitForSync(id);

    await db.query(`
      CREATE OR REPLACE FUNCTION test_fail_audit() RETURNS trigger AS $$
      BEGIN RAISE EXCEPTION 'forced audit failure'; END $$ LANGUAGE plpgsql
    `);
    await db.query(`
      CREATE TRIGGER test_fail_audit BEFORE INSERT ON audit_logs
      FOR EACH ROW WHEN (NEW.entidad_id = ${Number(id)}) EXECUTE FUNCTION test_fail_audit()
    `);
    const silence = vi.spyOn(console, 'error').mockImplementation(() => {});

    try {
      const response = await server.request('PATCH', `/api/citas/${id}/cancelar`, {
        token: advisor.token,
        body: { motivo: 'Should be rolled back' },
      });
      expect(response.status).toBe(500);
      expect((await findRow(id)).estado).toBe('PROGRAMADA');
    } finally {
      silence.mockRestore();
      await db.query('DROP TRIGGER IF EXISTS test_fail_audit ON audit_logs');
      await db.query('DROP FUNCTION IF EXISTS test_fail_audit()');
    }
  });

  it('forbids an advisor from seeing or changing another advisor appointments', async () => {
    const created = await book('09', '15');
    const { id } = created.body;
    await waitForSync(id);
    const token = otherAdvisor.token;

    const detail = await server.request('GET', `/api/citas/${id}`, { token });
    const list = await server.request('GET', `/api/citas?advisorId=${advisor.id}`, { token });
    const reschedule = await server.request('PATCH', `/api/citas/${id}/reprogramar`, {
      token,
      body: { ...slot('10', '15'), motivo: 'Not mine' },
    });
    const cancel = await server.request('PATCH', `/api/citas/${id}/cancelar`, {
      token,
      body: { motivo: 'Not mine' },
    });

    expect([detail.status, list.status, reschedule.status, cancel.status]).toEqual([403, 403, 403, 403]);
    expect((await findRow(id)).estado).toBe('PROGRAMADA');
  });
});
