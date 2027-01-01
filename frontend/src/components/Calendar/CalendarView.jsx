import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { isPendingClose, useAppointments } from '../../appointments/useAppointments';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/react/daygrid';
import timeGridPlugin from '@fullcalendar/react/timegrid';
import interactionPlugin from '@fullcalendar/react/interaction';
import esLocale from '@fullcalendar/react/locales/es';
import classicThemePlugin from '@fullcalendar/react/themes/classic';

import '@fullcalendar/react/skeleton.css';
import '@fullcalendar/react/themes/classic/theme.css';
import '@fullcalendar/react/themes/classic/palette.css';
import AppointmentModal from './AppointmentModal';
import './CalendarView.css';

const STATUS_STYLES = {
  PROGRAMADA: { color: '#e2ebfc', label: 'Programada' },
  REPROGRAMADA: { color: '#e2ebfc', label: 'Reprogramada' },
  PENDIENTE: { color: '#fff0cf', label: 'Por cerrar' },
  COMPLETADA: { color: '#e3f4ea', label: 'Completada' },
  CANCELADA: { color: '#fbe3e1', label: 'Cancelada' },
  NO_ASISTIO: { color: '#fbe3e1', label: 'No asistió' },
};

function renderEvent({ event }) {
  const apt = event.extendedProps;
  return (
    <div className="apt-event" title={`${apt.clientName} · ${apt.service}`}>
      <small>
        {new Date(apt.start).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hour12: false })}
        {' · '}
        {STATUS_STYLES[apt.viewStatus].label}
      </small>
      <strong>{apt.clientName}</strong>
    </div>
  );
}

export default function CalendarView() {
  const { appointments, addAppointment, setStatus, reschedule, reload } = useAppointments();
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState(null);
  // Se lee de la lista para que el modal muestre los datos más recientes
  const selectedAppointment = appointments.find((apt) => apt.id === selectedId) ?? null;
  const [selectedDate, setSelectedDate] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // El botón "Nueva cita" del encabezado llega aquí con este estado
  const wantsNew = Boolean(location.state?.newAppointment);
  const today = new Date().toLocaleDateString('en-CA');

  const closeModal = () => {
    setIsModalOpen(false);
    if (wantsNew) navigate('/calendario', { replace: true, state: null });
  };

  const events = appointments.map((apt) => {
    const viewStatus = isPendingClose(apt) ? 'PENDIENTE' : apt.status;
    return {
      id: apt.id,
      title: `${apt.clientName} - ${apt.service}`,
      start: apt.start,
      end: apt.end,
      color: STATUS_STYLES[viewStatus].color,
      contrastColor: '#182338',
      className: `apt apt-${viewStatus.toLowerCase()}`,
      extendedProps: { ...apt, viewStatus },
    };
  });

  // Clic en una cita existente -> Abre modal en modo "Detalle"
  const handleEventClick = (info) => {
    setSelectedId(info.event.id);
    reload();
    setSelectedDate(null);
    setIsModalOpen(true);
  };

  // Clic en franja o día vacío -> Abre modal en modo "Agendar Nueva Cita"
  const handleDateClick = (info) => {
    setSelectedId(null);
    setSelectedDate(info.dateStr);
    setIsModalOpen(true);
  };

  const handleStatusChange = (id, newStatus, motivo) => {
    setStatus(id, newStatus, motivo);
    closeModal();
  };

  return (
    <div className="calendar-container">
      <div className="calendar-heading">
        <h1>Calendario</h1>
        <div className="calendar-legend">
          {Object.entries(STATUS_STYLES).map(([key, { label }]) => (
            <span key={key} className={`vv-chip legend-${key.toLowerCase()}`}>{label}</span>
          ))}
        </div>
      </div>

      <div className="calendar-card">
        <FullCalendar
          key={appointments.map((a) => `${a.id}-${a.start}-${a.status}`).join('|')}
          plugins={[dayGridPlugin, timeGridPlugin, interactionPlugin, classicThemePlugin]}
          initialView="timeGridWeek"
          headerToolbar={{
            left: 'prev,next today',
            center: 'title',
            right: 'timeGridWeek,dayGridMonth',
          }}
          buttonText={{
            today: 'Hoy',
            month: 'Mes',
            week: 'Semana',
          }}
          locales={[esLocale]}
          locale="es"
          events={events}
          eventContent={renderEvent}
          eventDisplay="block"
          nowIndicator={true}
          slotMinTime="08:00:00"
          slotMaxTime="20:00:00"
          allDaySlot={false}
          eventClick={handleEventClick}
          dateClick={handleDateClick}
          editable={false}
          selectable={true}
          height="auto"
          dayMaxEvents={3}
        />
      </div>

      <AppointmentModal
        isOpen={isModalOpen || wantsNew}
        onClose={closeModal}
        appointment={wantsNew ? null : selectedAppointment}
        newDate={wantsNew ? location.state.date || today : selectedDate}
        duration={wantsNew ? location.state.duration : undefined}
        onStatusChange={handleStatusChange}
        onCreateAppointment={addAppointment}
        onReschedule={reschedule}
      />
    </div>
  );
}