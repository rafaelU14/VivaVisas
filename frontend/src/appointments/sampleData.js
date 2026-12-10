// Datos de ejemplo (antes en CalendarView). Reemplazar por la API de citas.
const at = (dayOffset, hour) => {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, 0, 0, 0);
  return d.toISOString();
};

export const INITIAL_APPOINTMENTS = [
  {
    id: '1',
    clientName: 'Carlos Mendoza',
    service: 'Visa B1/B2 Turismo',
    applicants: 1,
    modality: 'Presencial',
    estimatedFee: '$185 USD',
    location: 'Oficina',
    start: at(0, 10),
    end: at(0, 11),
    status: 'PROGRAMADA',
    notes: 'Revisión preliminar de formulario DS-160.',
  },
  {
    id: '2',
    clientName: 'María Fernanda Gómez',
    service: 'Renovación Visa F-1 Estudiante',
    applicants: 2,
    modality: 'En línea',
    estimatedFee: '$320 USD',
    location: 'https://meet.google.com/viv-visas-asesoria',
    start: at(1, 12),
    end: at(1, 13),
    status: 'PROGRAMADA',
    notes: 'Trae I-20 actualizado.',
  },
  {
    id: '3',
    clientName: 'Alejandro Ruiz',
    service: 'Asesoría Residencia Permanente',
    applicants: 1,
    modality: 'Presencial',
    estimatedFee: '$250 USD',
    location: 'Oficina Central — Viva Visas Reforma',
    start: at(-1, 15),
    end: at(-1, 16),
    status: 'COMPLETADA',
    notes: 'Documentación entregada completa.',
  },
  {
    id: '4',
    clientName: 'Sofía Valenzuela',
    service: 'Trámite Visa de Trabajo H-1B',
    applicants: 1,
    modality: 'En línea',
    estimatedFee: '$460 USD',
    location: 'https://meet.google.com/viv-visas-asesoria',
    start: at(2, 9),
    end: at(2, 10),
    status: 'CANCELADA',
    notes: 'Cancelada por el cliente por motivos de viaje.',
  },
];
