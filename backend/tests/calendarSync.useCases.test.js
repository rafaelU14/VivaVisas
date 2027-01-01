import { describe, it, expect, vi } from 'vitest';
import {
  mapAppointmentToCalendarEvent,
  makeSyncAppointmentToCalendar,
} from '../src/application/useCases/appointments/syncAppointmentToCalendar.js';

const appointment = {
  id: 7,
  clientName: 'Ana Pérez',
  service: 'Visa de turismo',
  modality: 'PRESENCIAL',
  locationOrLink: 'Oficina Quito',
  applicantsCount: 2,
  estimatedFee: '150.00',
  notes: 'Traer pasaportes',
  startTime: '2027-01-05T15:00:00-05:00',
  endTime: '2027-01-05T16:00:00-05:00',
};

function makeRepo(overrides = {}) {
  return {
    findAppointmentById: vi.fn(async () => appointment),
    saveCalendarSyncResult: vi.fn(async () => {}),
    ...overrides,
  };
}

describe('mapAppointmentToCalendarEvent', () => {
  it('maps appointment fields to a calendar event payload', () => {
    const event = mapAppointmentToCalendarEvent(appointment);

    expect(event.summary).toBe('Visa de turismo - Ana Pérez');
    expect(event.startTime).toBe(new Date(appointment.startTime).toISOString());
    expect(event.endTime).toBe(new Date(appointment.endTime).toISOString());
    expect(event.location).toBe('Oficina Quito');
    expect(event.description).toContain('Cliente: Ana Pérez');
    expect(event.description).toContain('Notas: Traer pasaportes');
    expect(event.description).toContain('ID de cita: 7');
  });
});

describe('syncAppointmentToCalendar', () => {
  it('stores google_event_id and SYNCED status on success', async () => {
    const repo = makeRepo();
    const gateway = { createEvent: vi.fn(async () => ({ googleEventId: 'evt_123' })) };
    const sync = makeSyncAppointmentToCalendar({ appointmentRepository: repo, calendarGateway: gateway, logger: { error: vi.fn() } });

    const result = await sync(7);

    expect(result).toBe('evt_123');
    expect(repo.saveCalendarSyncResult).toHaveBeenCalledWith({ id: 7, googleEventId: 'evt_123', syncStatus: 'SYNCED' });
  });

  it('marks FAILED and does not throw when Google fails', async () => {
    const repo = makeRepo();
    const gateway = { createEvent: vi.fn(async () => { throw new Error('Google unavailable'); }) };
    const logger = { error: vi.fn() };
    const sync = makeSyncAppointmentToCalendar({ appointmentRepository: repo, calendarGateway: gateway, logger });

    await expect(sync(7)).resolves.toBeNull();
    expect(repo.saveCalendarSyncResult).toHaveBeenCalledWith({ id: 7, googleEventId: null, syncStatus: 'FAILED' });
    expect(logger.error).toHaveBeenCalled();
  });
});
