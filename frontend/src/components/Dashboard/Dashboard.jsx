import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { isPendingClose, useAppointments } from '../../appointments/useAppointments';
import './Dashboard.css';

const TINTS = ['violet', 'teal', 'pink', 'blue', 'peach'];

const format = (date, options) => new Date(date).toLocaleString('es', options);

function Row({ apt, children }) {
  const parts = apt.clientName.split(' ');
  const initials = parts[0][0] + (parts.length > 1 ? parts.at(-1)[0] : '');
  const tint = TINTS[[...apt.clientName].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length];

  return (
    <li className="today-row">
      <div>
        <strong>{format(apt.start, { hour: '2-digit', minute: '2-digit', hour12: false })}</strong>
        <small>{format(apt.start, { weekday: 'short', day: 'numeric' })}</small>
      </div>
      <span className={`today-avatar ${tint}`} aria-hidden="true">{initials}</span>
      <div>
        <strong>{apt.clientName}</strong>
        <small>{apt.service}</small>
      </div>
      <div className="today-actions">{children}</div>
    </li>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { appointments, setStatus } = useAppointments();
  const [lastChange, setLastChange] = useState(null);

  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const firstName = user?.nombre?.split(' ')[0];

  const scheduled = appointments
    .filter((a) => a.status === 'PROGRAMADA')
    .sort((a, b) => new Date(a.start) - new Date(b.start));
  const pending = scheduled.filter((a) => isPendingClose(a, now));
  const upcoming = scheduled.filter((a) => !isPendingClose(a, now));

  // Semana de lunes a domingo
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const nextMonday = new Date(monday);
  nextMonday.setDate(monday.getDate() + 7);
  const inWeek = (a) => new Date(a.start) >= monday && new Date(a.start) < nextMonday;

  const change = (apt, status) => {
    if (status === 'CANCELADA' && !window.confirm(`¿Cancelar la cita de ${apt.clientName}?`)) return;
    setStatus(apt.id, status);
    setLastChange({ id: apt.id, name: apt.clientName, status });
  };

  return (
    <div>
      <h1>{greeting}{firstName ? `, ${firstName}` : ''}</h1>
      <p className="today-subtitle">
        {format(now, { weekday: 'long', day: 'numeric', month: 'long' })}
        {pending.length > 0 && ` · ${pending.length} ${pending.length === 1 ? 'cita' : 'citas'} por cerrar`}
      </p>

      {lastChange && (
        <div className="today-undo" role="status">
          Cita de {lastChange.name} marcada como {lastChange.status.toLowerCase()}.
          <button
            type="button"
            className="vv-btn vv-btn--quiet"
            onClick={() => {
              setStatus(lastChange.id, 'PROGRAMADA');
              setLastChange(null);
            }}
          >
            Deshacer
          </button>
        </div>
      )}

      <div className="today-grid">
        <div>
          {pending.length > 0 && (
            <section className="vv-card today-card pending">
              <header>
                <h2>Por cerrar</h2>
                <span className="vv-chip vv-chip--warn">{pending.length} {pending.length === 1 ? 'pendiente' : 'pendientes'}</span>
              </header>
              <ul>
                {pending.map((apt) => (
                  <Row key={apt.id} apt={apt}>
                    <button type="button" className="vv-btn vv-btn--success" onClick={() => change(apt, 'COMPLETADA')}>
                      ✓ Marcar completada
                    </button>
                    <button type="button" className="vv-btn vv-btn--danger" onClick={() => change(apt, 'CANCELADA')}>
                      ✕ Cancelar cita
                    </button>
                  </Row>
                ))}
              </ul>
            </section>
          )}

          <section className="vv-card today-card">
            <header><h2>Próximas citas</h2></header>
            {upcoming.length === 0 ? (
              <p className="today-empty">No hay citas programadas.</p>
            ) : (
              <ul>
                {upcoming.map((apt) => (
                  <Row key={apt.id} apt={apt}>
                    <span className="vv-chip">Programada</span>
                  </Row>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="vv-card today-week">
          <h2>Esta semana</h2>
          <div className="today-stat warn"><b>{pending.filter(inWeek).length}</b>Por cerrar</div>
          <div className="today-stat"><b>{upcoming.filter(inWeek).length}</b>Programadas</div>
          <Link to="/calendario">Ver calendario →</Link>
        </aside>
      </div>
    </div>
  );
}
