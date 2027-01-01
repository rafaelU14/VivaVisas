import { z } from 'zod';

export const createAppointmentSchema = z
  .object({
    clientId: z.coerce.number({ required_error: 'El cliente es obligatorio.' }).int().positive(),
    advisorId: z.coerce.number({ required_error: 'El asesor es obligatorio.' }).int().positive(),
    service: z
      .string({ required_error: 'El servicio es obligatorio.' })
      .trim()
      .min(1, 'El servicio no puede estar vacío.')
      .max(150),
    modality: z.string().trim().max(30).optional(),
    locationOrLink: z.string().trim().max(255).nullish(),
    isGroup: z.boolean().optional(),
    applicantsCount: z.coerce.number().int().positive().optional(),
    startTime: z.iso.datetime({ offset: true, message: 'La fecha de inicio es inválida.' }),
    endTime: z.iso.datetime({ offset: true, message: 'La fecha de fin es inválida.' }),
    estimatedFee: z.coerce.number().nonnegative().nullish(),
    notes: z.string().max(5000).nullish(),
  })
  .refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'La hora de fin debe ser posterior a la hora de inicio.',
    path: ['endTime'],
  });