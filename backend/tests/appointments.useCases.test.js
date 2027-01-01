import { describe, it, expect } from 'vitest';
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
    async findAppointmentForUpdate(id) {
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

function createFakeUnitOfWork(repo) {
  return { run: (work) => work(repo) };
}

describe('Appointments Use Cases', () => {
  it('createAppointment creates appointment and rejects overlapping slot', async () => {
    const repo = createFakeRepo();
    const createAppointment = makeCreateAppointment({ appointmentRepository: repo });

    const created = await createAppointment({
      clientId: 1,
      advisorId: 2,
      service: 'Visa B1/B2',
      startTime: '2026-12-22T15:00:00.000Z',
      endTime: '2026-12-22T16:00:00.000Z',
    });
    expect(created.id).toBe(1);

    await expect(
      createAppointment({
        clientId: 1,
        advisorId: 2,
        service: 'Visa B1/B2',
        startTime: '2026-12-22T15:30:00.000Z',
        endTime: '2026-12-22T16:30:00.000Z',
      })
    ).rejects.toThrow(ConflictError);
  });

  it('createAppointment throws NotFoundError when client does not exist', async () => {
    const repo = createFakeRepo();
    const createAppointment = makeCreateAppointment({ appointmentRepository: repo });

    await expect(
      createAppointment({
        clientId: 999,
        advisorId: 2,
        service: 'Visa B1/B2',
        startTime: '2026-12-22T15:00:00.000Z',
        endTime: '2026-12-22T16:00:00.000Z',
      })
    ).rejects.toThrow(NotFoundError);
  });

  it('rescheduleAppointment blocks unauthorized advisor and canceled appointments', async () => {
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

    const reschedule = makeRescheduleAppointment({ 
      unitOfWork: createFakeUnitOfWork(repo), 
    });

    await expect(
      reschedule({
        id: 10,
        startTime: '2026-12-22T18:00:00.000Z',
        endTime: '2026-12-22T19:00:00.000Z',
        motivo: 'Cambio',
        actor: { id: 99, role: 'ADVISOR' },
      })
    ).rejects.toThrow(ForbiddenError);

    await expect(
      reschedule({
        id: 11,
        startTime: '2026-12-22T18:00:00.000Z',
        endTime: '2026-12-22T19:00:00.000Z',
        motivo: 'Cambio',
        actor: { id: 2, role: 'ADVISOR' },
      })
    ).rejects.toThrow(ConflictError);
  });

  it('getAvailability propagates database errors and returns no slots', async () => {
    const repo = createFakeRepo();
    repo.getAppointmentsByDate = async () => {
      throw new Error('connection terminated unexpectedly');
    };

    const getAvailability = makeGetAvailability({
      appointmentRepository: repo,
      clock: () => new Date('2026-12-22T08:00:00'),
    });

    await expect(
      getAvailability({ fecha: '2026-12-22', duracion: 60 })
    ).rejects.toThrow('connection terminated unexpectedly');
  });

  it('cancelAppointment cancels appointment and writes audit log', async () => {
    const repo = createFakeRepo([
      {
        id: 10,
        advisorId: 2,
        status: 'PROGRAMADA',
        startTime: '2026-12-22T15:00:00.000Z',
        endTime: '2026-12-22T16:00:00.000Z',
      },
    ]);

    const cancel = makeCancelAppointment({ 
      unitOfWork: createFakeUnitOfWork(repo)
    });
    const result = await cancel({
      id: 10,
      motivo: 'Cliente reprograma luego',
      actor: { id: 2, role: 'ADVISOR' },
    });

    expect(result.status).toBe('CANCELADA');
    expect(repo.audits).toHaveLength(1);
  });

  it('getAvailability rejects invalid duration and returns slots with injected clock', async () => {
    const repo = createFakeRepo();
    const getAvailability = makeGetAvailability({
      appointmentRepository: repo,
      clock: () => new Date('2026-12-22T08:00:00'),
    });

    await expect(
      getAvailability({ fecha: '2026-12-22', duracion: 0 })
    ).rejects.toThrow(ValidationError);

    const res = await getAvailability({ fecha: '2026-12-22', duracion: 60 });
    expect(res.total_disponibles).toBe(8);
  });

  it('cancelAppointment needs only the methods it uses', async () => {
  const repo = {
    findAppointmentForUpdate: async () => ({ id: 1, advisorId: 2, status: 'PROGRAMADA' }),
    updateStatus: async ({ status }) => ({ id: 1, status }),
    logAudit: async () => {},
  };
  const cancel = makeCancelAppointment({ unitOfWork: createFakeUnitOfWork(repo) });

  const result = await cancel({ id: 1, motivo: 'Test', actor: { id: 2, role: 'ADVISOR' } });

  expect(result.status).toBe('CANCELADA');
});
});
