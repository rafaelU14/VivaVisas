import './helpers/testEnv.js';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import app from '../src/infrastructure/http/app.js';
import { signToken } from '../src/infrastructure/http/middlewares/authMiddleware.js';
import { installFakeDatabase } from './helpers/fakeDatabase.js';
import { startTestServer } from './helpers/testServer.js';

const CLIENT = { id: 1, nombres: 'Ana', apellidos: 'Paz', activo: true };
let appointment;
let audits;
let server;
const token = signToken({ id: 1, role: 'ADMIN' });

function handleSql(sql, params) {
  if (sql.startsWith('SELECT role, status FROM usuarios')) return [{ role: 'ADMIN', status: true }];
  if (sql.startsWith('UPDATE clientes')) {
    const id = sql.includes('activo = false') ? params[0] : params[5];
    return id === CLIENT.id ? [{ ...CLIENT }] : [];
  }
  if (sql.startsWith('UPDATE citas')) {
    appointment = sql.includes('fecha_inicio = $2')
      ? { ...appointment, startTime: params[1], endTime: params[2], status: params[3] }
      : { ...appointment, status: params[1] };
    return [appointment];
  }
  if (sql.startsWith('INSERT INTO audit_logs')) {
    audits.push({ action: params[1], newData: JSON.parse(params[4]) });
    return [];
  }
  if (sql.endsWith('FOR UPDATE')) return [appointment];
  if (sql.includes('FROM clientes') && sql.includes('activo = true')) return [CLIENT];
  return [];
}

beforeAll(async () => {
  installFakeDatabase(handleSql);
  server = await startTestServer(app);
});
afterAll(() => server.close());

beforeEach(() => {
  audits = [];
  appointment = {
    id: 10,
    advisorId: 2,
    status: 'PROGRAMADA',
    startTime: '2027-01-04T15:00:00.000Z',
    endTime: '2027-01-04T16:00:00.000Z',
    rescheduleCount: 0,
  };
});

describe('Resultados de UPDATE', () => {
  it('dar de baja un cliente inexistente responde 404', async () => {
    const res = await server.request('DELETE', '/api/clientes/999', { token });
    expect(res.status).toBe(404);
  });

  it('dar de baja un cliente existente responde 200', async () => {
    const res = await server.request('DELETE', '/api/clientes/1', { token });
    expect(res.status).toBe(200);
  });

  it('editar un cliente devuelve el objeto actualizado', async () => {
    const res = await server.request('PUT', '/api/clientes/1', {
      token,
      body: { nombres: 'Ana', apellidos: 'Paz', email: 'ana@ejemplo.com', telefono: '+593991234567' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 1, nombres: 'Ana' });
  });

  it('cancelar devuelve la cita cancelada', async () => {
    const res = await server.request('PATCH', '/api/citas/10/cancelar', {
      token,
      body: { motivo: 'Viaje' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 10, status: 'CANCELADA' });
  });

  it('reprogramar devuelve la cita con su nuevo horario', async () => {
    const startTime = '2027-01-05T15:00:00.000Z';
    const res = await server.request('PATCH', '/api/citas/10/reprogramar', {
      token,
      body: { startTime, endTime: '2027-01-05T16:00:00.000Z', motivo: 'Viaje' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 10, status: 'REPROGRAMADA', startTime });
  });

  it.each(['COMPLETADA', 'NO_ASISTIO'])('cambiar a %s audita el nuevo estado', async (estado) => {
    const res = await server.request('PATCH', '/api/citas/10/estado', { token, body: { estado } });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: 10, status: estado });
    expect(audits).toHaveLength(1);
    expect(audits[0].newData).toMatchObject({ status: estado, startTime: appointment.startTime });
  });
});
