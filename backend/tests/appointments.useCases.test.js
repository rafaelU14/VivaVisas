import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCreateAppointment } from '../src/application/useCases/appointments/createAppointment.js';
import { makeRescheduleAppointment } from '../src/application/useCases/appointments/rescheduleAppointment.js';
import { makeCancelAppointment } from '../src/application/useCases/appointments/cancelAppointment.js';
import { makeGetAvailability } from '../src/application/useCases/appointments/getAvailability.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../src/domain/errors/DomainError.js';

function createFakeRepo(seed = []) {
  const appointments = [...seed];
  const audits = [];

  return {
    audits,
    async clientExists(id) {
      return id === 1;
    },
    async advisorExists(id) {
      return id === 2;
    },
    async createAppointment(data) {
      const created = { id: appointments.length + 1, status: 'PROGRAMADA', ...data };
      appointments.push(created);
      return created;
    },
    async findAppointments() {
      return appointments;
    },
    async findAppointmentById(id) {
      return appointments.find((a) => a.id === id) || null;
    },
    async getAppointmentsByDate(dateString, advisorId) {
      return appointments.filter((a) => {
        const day = new Date(a.startTime).toISOString().split('T')[0];
        return day === dateString && (!advisorId || a.advisorId === advisorId);
      });
    },
    async updateSchedule({ id, startTime, endTime, reason, status }) {
      const item = appointments.find((a) => a.id === id);
      item.startTime = startTime;
      item.endTime = endTime;
      item.status = status;
      item.changeReason = reason;
      return item;
    },
    async updateStatus({ id, status, reason }) {
      const item = appointments.find((a) => a.id === id);
      item.status = status;
      item.changeReason = reason;
      return item;
    },
    async logAudit(entry) {
      audits.push(entry);
    },
  };
}

test('createAppointment creates appointment and rejects overlapping slot', async () => {
  const repo = createFakeRepo();
  const createAppointment = makeCreateAppointment({ appointmentRepository: repo });

  const created = await createAppointment({
    clientId: 1,
    advisorId: 2,
    service: 'Visa B1/B2',
    startTime: '2026-12-22T15:00:00.000Z',
    endTime: '2026-12-22T16:00:00.000Z',
  });
  assert.equal(created.id, 1);

  await assert.rejects(
    () =>
      createAppointment({
        clientId: 1,
        advisorId: 2,
        service: 'Visa B1/B2',
        startTime: '2026-12-22T15:30:00.000Z',
        endTime: '2026-12-22T16:30:00.000Z',
      }),
    ConflictError
  );
});

test('createAppointment throws NotFoundError when client does not exist', async () => {
  const repo = createFakeRepo();
  const createAppointment = makeCreateAppointment({ appointmentRepository: repo });

  await assert.rejects(
    () =>
      createAppointment({
        clientId: 999,
        advisorId: 2,
        service: 'Visa B1/B2',
        startTime: '2026-12-22T15:00:00.000Z',
        endTime: '2026-12-22T16:00:00.000Z',
      }),
    NotFoundError
  );
});

test('rescheduleAppointment blocks unauthorized advisor and canceled appointments', async () => {
  const repo = createFakeRepo([
    {
      id: 10,
      advisorId: 2,
      status: 'PROGRAMADA',
      startTime: '2026-12-22T15:00:00.000Z',
      endTime: '2026-12-22T16:00:00.000Z',
    },
    {
      id: 11,
      advisorId: 2,
      status: 'CANCELADA',
      startTime: '2026-12-22T17:00:00.000Z',
      endTime: '2026-12-22T18:00:00.000Z',
    },
  ]);

  const reschedule = makeRescheduleAppointment({ appointmentRepository: repo });

  await assert.rejects(
    () =>
      reschedule({
        id: 10,
        startTime: '2026-12-22T18:00:00.000Z',
        endTime: '2026-12-22T19:00:00.000Z',
        motivo: 'Cambio',
        actor: { id: 99, role: 'ADVISOR' },
      }),
    ForbiddenError
  );

  await assert.rejects(
    () =>
      reschedule({
        id: 11,
        startTime: '2026-12-22T18:00:00.000Z',
        endTime: '2026-12-22T19:00:00.000Z',
        motivo: 'Cambio',
        actor: { id: 2, role: 'ADVISOR' },
      }),
    ConflictError
  );
});

test('cancelAppointment cancels appointment and writes audit log', async () => {
  const repo = createFakeRepo([
    {
      id: 10,
      advisorId: 2,
      status: 'PROGRAMADA',
      startTime: '2026-12-22T15:00:00.000Z',
      endTime: '2026-12-22T16:00:00.000Z',
    },
  ]);

  const cancel = makeCancelAppointment({ appointmentRepository: repo });
  const result = await cancel({
    id: 10,
    motivo: 'Cliente reprograma luego',
    actor: { id: 2, role: 'ADVISOR' },
  });

  assert.equal(result.status, 'CANCELADA');
  assert.equal(repo.audits.length, 1);
});

test('getAvailability rejects invalid duration and returns slots with injected clock', async () => {
  const repo = createFakeRepo();
  const getAvailability = makeGetAvailability({
    appointmentRepository: repo,
    clock: () => new Date('2026-12-22T08:00:00'),
  });

  await assert.rejects(
    () => getAvailability({ fecha: '2026-12-22', duracion: 0 }),
    ValidationError
  );

  const res = await getAvailability({ fecha: '2026-12-22', duracion: 60 });
  assert.equal(res.total_disponibles, 8);
});
