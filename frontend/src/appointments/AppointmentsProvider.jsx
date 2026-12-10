import { useState } from 'react';
import { AppointmentsContext } from './useAppointments';
import { INITIAL_APPOINTMENTS } from './sampleData';

export default function AppointmentsProvider({ children }) {
  const [appointments, setAppointments] = useState(INITIAL_APPOINTMENTS);

  const update = (id, changes) =>
    setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, ...changes } : a)));

  const value = {
    appointments,
    addAppointment: (apt) => setAppointments((prev) => [...prev, apt]),
    setStatus: (id, status) => update(id, { status }),
    reschedule: (id, start, end) => update(id, { start, end }),
  };

  return <AppointmentsContext.Provider value={value}>{children}</AppointmentsContext.Provider>;
}
