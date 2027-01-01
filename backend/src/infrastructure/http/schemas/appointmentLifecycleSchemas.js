import { z } from 'zod';
import { APPOINTMENT_STATUS } from '../../../domain/appointments/appointmentStatus.js';

const reasonSchema = z
  .string({ required_error: 'El motivo es obligatorio.' })
  .trim()
  .min(1, 'El motivo es obligatorio.')
  .max(500);

export const rescheduleAppointmentSchema = z
  .object({
    startTime: z.iso.datetime({ offset: true, message: 'La fecha de inicio es inválida.' }),
    endTime: z.iso.datetime({ offset: true, message: 'La fecha de fin es inválida.' }),
    motivo: reasonSchema,
  })
  .refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'La hora de fin debe ser posterior a la hora de inicio.',
    path: ['endTime'],
  });

export const cancelAppointmentSchema = z.object({
  motivo: reasonSchema,
});

export const changeAppointmentStatusSchema = z.object({
  estado: z.enum([APPOINTMENT_STATUS.COMPLETED, APPOINTMENT_STATUS.NO_SHOW], {
    message: 'El estado debe ser COMPLETADA o NO_ASISTIO.',
  }),
});