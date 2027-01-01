import { useCallback, useEffect, useState } from 'react';
import { AppointmentsContext } from './useAppointments';
import { useAuth } from '../../context/AuthContext';
import * as appointmentService from '../services/appointmentService';

function defaultRange() {
  const now = new Date();
  return {
    from: new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString(),
    to: new Date(now.getFullYear(), now.getMonth() + 6, 1).toISOString(),
  };
}

export default function AppointmentsProvider({ children }) {
  const { token } = useAuth();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    if (!token) return;

    setLoading(true);
    try {
      const { from, to } = defaultRange();
      const data = await appointmentService.getAppointments({ token, from, to });
      setAppointments(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    reload();
  }, [reload]);

  const mutate = useCallback(
    async (operation) => {
      try {
        await operation();
        await reload();
        return { ok: true };
      } catch (err) {
        return { ok: false, message: err.message, status: err.status };
      }
    },
    [reload]
  );

  const value = {
    appointments,
    loading,
    error,
    reload,

    addAppointment: (body) => mutate(() => appointmentService.createAppointment({ token, body })),

    setStatus: (id, status, motivo) => {
      if (status === 'CANCELADA') {
        return mutate(() => appointmentService.cancelAppointment({ token, id, motivo }));
      }
      return mutate(() => appointmentService.changeAppointmentStatus({ token, id, estado: status }));
    },

    reschedule: (id, start, end, motivo) =>
      mutate(() =>
        appointmentService.rescheduleAppointment({ token, id, startTime: start, endTime: end, motivo })
      ),
  };

  return <AppointmentsContext.Provider value={value}>{children}</AppointmentsContext.Provider>;
}