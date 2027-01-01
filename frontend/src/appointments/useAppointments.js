import { createContext, useContext } from 'react';

export const AppointmentsContext = createContext(null);
export const useAppointments = () => useContext(AppointmentsContext);

// "Por cerrar" se calcula en pantalla; no es un estado de la base de datos.
export const isPendingClose = (apt, now = new Date()) =>
  apt.status === 'PROGRAMADA' && new Date(apt.end) < now;
