import { describe, expect, it } from 'vitest';
import { generateDailyTimeSlots } from '../src/domain/rules/availabilityRules.js';

const generate = (overrides = {}) =>
  generateDailyTimeSlots({
    dateString: '2027-01-04',
    slotDuration: 60,
    currentTime: new Date('2027-01-03T08:00:00'),
    ...overrides,
  });

describe('Formato de los horarios disponibles', () => {
  it('entrega los campos que usa la vista de disponibilidad', () => {
    expect(generate()[0]).toEqual({
      hora_inicio: '09:00',
      hora_fin: '10:00',
      inicio: new Date('2027-01-04T09:00:00').toISOString(),
      fin: new Date('2027-01-04T10:00:00').toISOString(),
      duracion_minutos: 60,
    });
  });

  it('permite agrupar los horarios en mañana y tarde', () => {
    const slots = generate();
    expect(slots.filter((s) => s.hora_inicio < '12:00')).toHaveLength(3);
    expect(slots.filter((s) => s.hora_inicio >= '12:00')).toHaveLength(5);
  });

  it('omite el horario ocupado por una cita activa', () => {
    const slots = generate({
      existingAppointments: [
        {
          status: 'PROGRAMADA',
          start: new Date('2027-01-04T10:00:00'),
          end: new Date('2027-01-04T11:00:00'),
        },
      ],
    });
    expect(slots.map((s) => s.hora_inicio)).not.toContain('10:00');
    expect(slots).toHaveLength(7);
  });
});
