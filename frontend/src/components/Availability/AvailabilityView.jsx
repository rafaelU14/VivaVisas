import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../context/AuthContext';
import './AvailabilityView.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

const toKey = (date) => date.toLocaleDateString('en-CA'); // YYYY-MM-DD local
const addDays = (date, n) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + n);
const isWeekend = (date) => date.getDay() === 0 || date.getDay() === 6;

// Hoy, o el siguiente día laborable si la jornada ya terminó
function firstBookableDay() {
  const now = new Date();
  let day = addDays(now, now.getHours() >= 17 ? 1 : 0);
  while (isWeekend(day)) day = addDays(day, 1);
  return day;
}

export default function AvailabilityView() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(firstBookableDay);
  const [duration, setDuration] = useState(60);
  const fecha = toKey(selected);

  const { data: slots = [], isPending, error } = useQuery({
    queryKey: ['disponibilidad', fecha, duration],
    staleTime: 0,
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ fecha, duracion: String(duration) });
      const response = await fetch(`${API_URL}/api/citas/disponibilidad?${params}`, {
        headers: { Authorization: `Bearer ${token}` },
        signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'No se pudo consultar la disponibilidad.');
      return data.slots || [];
    },
  });

  const monday = addDays(selected, -((selected.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const periods = [
    { label: 'Mañana', slots: slots.filter((s) => s.hora_inicio < '12:00') },
    { label: 'Tarde', slots: slots.filter((s) => s.hora_inicio >= '12:00') },
  ].filter((p) => p.slots.length > 0);

  const book = (slot) =>
    navigate('/calendario', {
      state: { newAppointment: true, date: `${fecha}T${slot.hora_inicio}`, duration },
    });

  return (
    <div className="availability">
      <div className="availability-heading">
        <h1>Disponibilidad</h1>
        <div className="segmented" role="group" aria-label="Duración de la cita">
          {[30, 60, 90].map((minutes) => (
            <button key={minutes} type="button" aria-pressed={duration === minutes} onClick={() => setDuration(minutes)}>
              {minutes} min
            </button>
          ))}
        </div>
      </div>

      <section className="vv-card availability-card">
        <div className="week-strip">
          <button type="button" className="week-arrow" aria-label="Semana anterior" onClick={() => setSelected(addDays(selected, -7))}>‹</button>
          {week.map((day) => (
            <button
              key={toKey(day)}
              type="button"
              className={`week-day ${isWeekend(day) ? 'weekend' : ''}`}
              aria-pressed={toKey(day) === fecha}
              onClick={() => setSelected(day)}
            >
              <small>{day.toLocaleDateString('es', { weekday: 'short' })}</small>
              {day.getDate()}
            </button>
          ))}
          <button type="button" className="week-arrow" aria-label="Semana siguiente" onClick={() => setSelected(addDays(selected, 7))}>›</button>
        </div>

        <div className="availability-body">
          <p className="availability-date">
            <strong>{selected.toLocaleDateString('es', { weekday: 'long', day: 'numeric', month: 'long' })}</strong>
            {!isPending && !error && slots.length > 0 &&
              ` · ${slots.length} ${slots.length === 1 ? 'horario libre' : 'horarios libres'}`}
          </p>

          {error ? (
            <div className="panel-error">{error.message}</div>
          ) : isPending ? (
            <p className="availability-empty">Consultando horarios...</p>
          ) : slots.length === 0 ? (
            <p className="availability-empty">No hay horarios libres este día. Prueba con otra fecha.</p>
          ) : (
            periods.map((period) => (
              <div key={period.label} className="period">
                <h2>{period.label}</h2>
                <div className="period-slots">
                  {period.slots.map((slot) => (
                    <button
                      key={slot.hora_inicio}
                      type="button"
                      className="slot"
                      title={`Agendar de ${slot.hora_inicio} a ${slot.hora_fin}`}
                      onClick={() => book(slot)}
                    >
                      {slot.hora_inicio}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
