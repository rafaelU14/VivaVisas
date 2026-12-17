import React, { useState, useEffect } from 'react';
import { useAuth } from '../../../context/AuthContext';
import * as clientService from '../../services/clientService';
import * as appointmentService from '../../services/appointmentService';

const parseFee = (value) => {
  const amount = Number(String(value).replace(/[^0-9.]/g, ''));
  return Number.isFinite(amount) && amount > 0 ? amount : null;
};

const SERVICE_FEES = {
  'Visa B1/B2 Turismo': '$185 USD',
  'Renovación Visa F-1 Estudiante': '$160 USD',
  'Asesoría Residencia Permanente': '$250 USD',
  'Trámite Visa de Trabajo H-1B': '$460 USD',
};

const STATUS_STYLES = {
  PROGRAMADA: { bg: '#dbeafe', color: '#1e40af', label: 'Programada' },
  REPROGRAMADA: { bg: '#e0e7ff', color: '#3730a3', label: 'Reprogramada' },
  COMPLETADA: { bg: '#dcfce7', color: '#166534', label: 'Completada' },
  CANCELADA: { bg: '#fee2e2', color: '#991b1b', label: 'Cancelada' },
  NO_ASISTIO: { bg: '#fef3c7', color: '#92400e', label: 'No asistió' },
};

const MODIFIABLE = ['PROGRAMADA', 'REPROGRAMADA'];

export default function AppointmentModal({
  isOpen,
  onClose,
  appointment,
  newDate,
  duration = 60,
  onStatusChange,
  onCreateAppointment,
  onReschedule,
}) {
  const isCreateMode = !appointment && !!newDate;
  const [isRescheduling, setIsRescheduling] = useState(false);
  const { token, user } = useAuth();
  const [clients, setClients] = useState([]);
  const [slots, setSlots] = useState([]);
  const [selectedSlot, setSelectedSlot] = useState(null);
  const [slotsMessage, setSlotsMessage] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    clientId: '',
    service: 'Visa B1/B2 Turismo',
    applicants: 1,
    modality: 'Presencial',
    location: 'Oficina Viva Viajes ',
    estimatedFee: '$185 USD',
    date: '',
    notes: '',
  });

  const [rescheduleData, setRescheduleData] = useState({ date: '', time: '' });
  const [cancelReason, setCancelReason] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');

  const handleModalClose = () => {
    setIsRescheduling(false);
    setSubmitError('');
    setCancelReason('');
    setRescheduleReason('');
    onClose();
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') handleModalClose();
    };
    if (isOpen) window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (newDate) {
      const datePart = newDate.includes('T') ? newDate.split('T')[0] : newDate;
      setFormData({
        clientId: '',
        service: 'Visa B1/B2 Turismo',
        applicants: 1,
        modality: 'Presencial',
        location: 'Oficina Viva Viajes',
        estimatedFee: '$185 USD',
        date: datePart,
        notes: '',
      });
    }
    setIsRescheduling(false);
    setSubmitError('');
  }, [newDate, isOpen]);

  useEffect(() => {
    if (appointment) {
      const d = new Date(appointment.start);
      setRescheduleData({
        date: d.toLocaleDateString('en-CA'),
        time: d.toTimeString().substring(0, 5),
      });
      setIsRescheduling(false);
      setSubmitError('');
    }
  }, [appointment]);

  useEffect(() => {
    if (!isOpen || !token) return;
    clientService
      .getClients({ token, limit: 100 })
      .then((data) => setClients(data.data || []))
      .catch(() => setClients([]));
  }, [isOpen, token]);

  useEffect(() => {
    if (!isOpen || !isCreateMode || !formData.date || !token) return;

    let cancelled = false;
    setSlotsMessage('Cargando horarios...');
    setSelectedSlot(null);

    appointmentService
      .getAvailability({ token, fecha: formData.date, duracion: duration, asesorId: user?.id })
      .then((data) => {
        if (cancelled) return;
        setSlots(data.slots);
        setSlotsMessage(data.slots.length ? '' : 'No hay horarios disponibles para esta fecha.');
        setSelectedSlot(data.slots[0] || null);
      })
      .catch((err) => {
        if (cancelled) return;
        setSlots([]);
        setSlotsMessage(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [formData.date, isOpen, isCreateMode, token, user?.id, duration]);

  if (!isOpen) return null;

  const handleServiceChange = (serviceName) => {
    setFormData((prev) => ({
      ...prev,
      service: serviceName,
      estimatedFee: SERVICE_FEES[serviceName] || '$100 USD',
    }));
  };

  const handleModalityChange = (modality) => {
    const defaultLocation =
      modality === 'En línea'
        ? 'https://meet.google.com/viv-visas-asesoria'
        : 'Oficina Viva Viajes';
    setFormData((prev) => ({ ...prev, modality, location: defaultLocation }));
  };

  const runAction = async (action) => {
    setSubmitting(true);
    setSubmitError('');
    const result = await action();
    setSubmitting(false);
    if (result.ok) {
      handleModalClose();
    } else {
      setSubmitError(result.message);
    }
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!formData.clientId) return setSubmitError('Selecciona un cliente.');
    if (!selectedSlot) return setSubmitError('Selecciona un horario disponible.');

    runAction(() =>
      onCreateAppointment({
        clientId: Number(formData.clientId),
        advisorId: user?.id,
        service: formData.service,
        applicantsCount: Number(formData.applicants) || 1,
        modality: formData.modality,
        locationOrLink: formData.location,
        estimatedFee: parseFee(formData.estimatedFee),
        startTime: selectedSlot.inicio,
        endTime: selectedSlot.fin,
        notes: formData.notes.trim() || null,
      })
    );
  };

  const handleRescheduleSubmit = (e) => {
    e.preventDefault();
    if (!rescheduleReason.trim()) return setSubmitError('El motivo es obligatorio.');

    const start = new Date(`${rescheduleData.date}T${rescheduleData.time}:00`);
    const end = new Date(start.getTime() + duration * 60000);

    runAction(() => onReschedule(appointment.id, start, end, rescheduleReason.trim()));
  };

  const handleCancelWithConfirmation = () => {
    if (!cancelReason.trim()) return setSubmitError('El motivo es obligatorio.');
    const confirmed = window.confirm(
      `¿Estás seguro de que deseas cancelar la cita de ${appointment.clientName}?`
    );
    if (!confirmed) return;

    runAction(() => onStatusChange(appointment.id, 'CANCELADA', cancelReason.trim()));
  };

  const handleCompleteClick = () => {
    runAction(() => onStatusChange(appointment.id, 'COMPLETADA'));
  };

  const errorBox = submitError && (
    <div style={errorStyle} role="alert">{submitError}</div>
  );

  const statusStyle = STATUS_STYLES[appointment?.status] || STATUS_STYLES.PROGRAMADA;
  const canModify = appointment && MODIFIABLE.includes(appointment.status);

  return (
    <div style={overlayStyle} onClick={handleModalClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ margin: 0, fontSize: '1.25rem', color: '#0f172a' }}>
            {isCreateMode
              ? 'Agendar Nueva Cita'
              : isRescheduling
              ? 'Reprogramar Cita'
              : 'Detalle del Trámite'}
          </h3>
          <button onClick={handleModalClose} style={closeBtnStyle}>✕</button>
        </div>

        {isCreateMode ? (
          <form onSubmit={handleCreateSubmit} style={formStyle}>
            {errorBox}
            <div>
              <label style={labelStyle}>Cliente *</label>
              <select
                value={formData.clientId}
                onChange={(e) => setFormData({ ...formData, clientId: e.target.value })}
                required
                style={inputStyle}
                autoFocus
              >
                <option value="">Selecciona un cliente</option>
                {clients.map((client) => (
                  <option key={client.id} value={client.id}>
                    {`${client.nombres} ${client.apellidos}`}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Servicio Consular *</label>
              <select
                value={formData.service}
                onChange={(e) => handleServiceChange(e.target.value)}
                style={inputStyle}
              >
                {Object.keys(SERVICE_FEES).map((serviceName) => (
                  <option key={serviceName} value={serviceName}>{serviceName}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle} htmlFor="apt-date">Fecha *</label>
              <input
                id="apt-date"
                type="date"
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                required
                style={inputStyle}
              />
            </div>
            <div style={gridStyle}>
              <div>
                <label style={labelStyle}>Nº de Solicitantes</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={formData.applicants}
                  onChange={(e) => setFormData({ ...formData, applicants: e.target.value })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Modalidad *</label>
                <select
                  value={formData.modality}
                  onChange={(e) => handleModalityChange(e.target.value)}
                  style={inputStyle}
                >
                  <option value="Presencial">Presencial</option>
                  <option value="En línea">En línea (Virtual)</option>
                </select>
              </div>
            </div>
            <div style={gridStyle}>
              <div>
                <label style={labelStyle}>Monto Estimado</label>
                <input
                  type="text"
                  value={formData.estimatedFee}
                  onChange={(e) => setFormData({ ...formData, estimatedFee: e.target.value })}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>Horario disponible</label>
                <select
                  value={selectedSlot?.hora_inicio || ''}
                  onChange={(e) => setSelectedSlot(slots.find((s) => s.hora_inicio === e.target.value) || null)}
                  required
                  style={inputStyle}
                  disabled={slots.length === 0}
                >
                  <option value="">{slotsMessage || 'Selecciona un horario'}</option>
                  {slots.map((slot) => (
                    <option key={slot.inicio} value={slot.hora_inicio}>
                      {slot.hora_inicio} - {slot.hora_fin}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label style={labelStyle}>
                {formData.modality === 'En línea' ? 'Enlace de Videollamada' : 'Ubicación / Sucursal'}
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Notas adicionales</label>
              <textarea
                placeholder="Documentos requeridos, requisitos especiales..."
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                rows={2}
                style={{ ...inputStyle, resize: 'vertical' }}
              />
            </div>
            <div style={actionsStyle}>
              <button type="button" onClick={handleModalClose} className="vv-btn vv-btn--quiet">
                Descartar
              </button>
              <button type="submit" className="vv-btn vv-btn--primary" disabled={submitting}>
                {submitting ? 'Agendando...' : 'Agendar Cita'}
              </button>
            </div>
          </form>
        ) : isRescheduling ? (
          <form onSubmit={handleRescheduleSubmit} style={formStyle}>
            {errorBox}
            <p style={{ margin: 0, fontSize: '0.9rem', color: '#64748b' }}>
              Modifica la fecha y hora para la cita de <strong>{appointment.clientName}</strong>:
            </p>
            <div>
              <label style={labelStyle}>Nueva Fecha</label>
              <input
                type="date"
                value={rescheduleData.date}
                onChange={(e) => setRescheduleData({ ...rescheduleData, date: e.target.value })}
                required
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Nueva Hora</label>
              <input
                type="time"
                value={rescheduleData.time}
                onChange={(e) => setRescheduleData({ ...rescheduleData, time: e.target.value })}
                required
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Motivo *</label>
              <textarea
                value={rescheduleReason}
                onChange={(e) => setRescheduleReason(e.target.value)}
                placeholder="Explica por qué se reprograma la cita"
                maxLength={500}
                rows={2}
                required
                style={{ ...inputStyle, resize: 'vertical' }}
              />
            </div>
            <div style={actionsStyle}>
              <button
                type="button"
                onClick={() => {
                  setIsRescheduling(false);
                  setSubmitError('');
                }}
                className="vv-btn vv-btn--quiet"
              >
                Volver
              </button>
              <button type="submit" className="vv-btn vv-btn--primary" disabled={submitting}>
                {submitting ? 'Guardando...' : 'Confirmar Reprogramación'}
              </button>
            </div>
          </form>
        ) : (
          appointment && (
            <div>
              {errorBox}
              <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <div>
                    <span style={labelStyle}>Cliente</span>
                    <p style={{ ...valueStyle, fontSize: '1.1rem', fontWeight: '600' }}>
                      {appointment.clientName}
                    </p>
                  </div>
                  <span
                    style={{
                      padding: '4px 10px',
                      borderRadius: '9999px',
                      fontSize: '0.8rem',
                      fontWeight: '600',
                      backgroundColor: statusStyle.bg,
                      color: statusStyle.color,
                    }}
                  >
                    {statusStyle.label}
                  </span>
                </div>
                <div style={gridStyle}>
                  <div>
                    <span style={labelStyle}>Servicio Consular</span>
                    <p style={valueStyle}>{appointment.service}</p>
                  </div>
                  <div>
                    <span style={labelStyle}>Aplicantes</span>
                    <p style={valueStyle}>{appointment.applicants || 1} persona(s)</p>
                  </div>
                </div>
                <div style={gridStyle}>
                  <div>
                    <span style={labelStyle}>Modalidad</span>
                    <p style={valueStyle}>{appointment.modality || 'Presencial'}</p>
                  </div>
                  <div>
                    <span style={labelStyle}>Monto Estimado</span>
                    <p style={{ ...valueStyle, color: '#16a34a', fontWeight: '600' }}>
                      {appointment.estimatedFee || '$185 USD'}
                    </p>
                  </div>
                </div>
                <div>
                  <span style={labelStyle}>
                    {appointment.modality === 'En línea' ? 'Enlace de la sesión' : 'Ubicación'}
                  </span>
                  {appointment.location?.startsWith('http') ? (
                    <a
                      href={appointment.location}
                      target="_blank"
                      rel="noreferrer"
                      style={{ fontSize: '0.9rem', color: '#2563eb', wordBreak: 'break-all' }}
                    >
                      {appointment.location}
                    </a>
                  ) : (
                    <p style={valueStyle}>{appointment.location || 'Oficina'}</p>
                  )}
                </div>
                <div>
                  <span style={labelStyle}>Fecha y Hora</span>
                  <p style={valueStyle}>
                    {new Date(appointment.start).toLocaleString('es-MX', {
                      dateStyle: 'full',
                      timeStyle: 'short',
                    })}
                  </p>
                </div>
                {appointment.rescheduleCount > 0 && (
                  <div>
                    <span style={labelStyle}>Reprogramaciones</span>
                    <p style={valueStyle}>
                      {appointment.rescheduleCount}
                      {appointment.changeReason ? ` · Último motivo: ${appointment.changeReason}` : ''}
                    </p>
                  </div>
                )}
                {appointment.notes && (
                  <div>
                    <span style={labelStyle}>Notas</span>
                    <p style={{ ...valueStyle, fontSize: '0.85rem', color: '#64748b' }}>
                      {appointment.notes}
                    </p>
                  </div>
                )}
                {canModify && (
                  <div>
                    <label style={labelStyle} htmlFor="cancel-reason">Motivo de cancelación *</label>
                    <textarea
                      id="cancel-reason"
                      value={cancelReason}
                      onChange={(e) => setCancelReason(e.target.value)}
                      placeholder="Obligatorio para cancelar"
                      maxLength={500}
                      rows={2}
                      style={{ ...inputStyle, resize: 'vertical' }}
                    />
                  </div>
                )}
              </div>
              <div style={actionsStyle}>
                {canModify && (
                  <>
                    <button
                      onClick={handleCancelWithConfirmation}
                      className="vv-btn vv-btn--danger"
                      disabled={submitting}
                    >
                      Cancelar cita
                    </button>
                    <button
                      onClick={() => setIsRescheduling(true)}
                      className="vv-btn vv-btn--outline"
                      disabled={submitting}
                    >
                      Reprogramar
                    </button>
                    <button
                      onClick={handleCompleteClick}
                      className="vv-btn vv-btn--success"
                      disabled={submitting}
                    >
                      Marcar completada
                    </button>
                  </>
                )}
                <button onClick={handleModalClose} className="vv-btn vv-btn--quiet">
                  Cerrar
                </button>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}

const overlayStyle = {
  position: 'fixed',
  top: 0,
  left: 0,
  width: '100vw',
  height: '100vh',
  backgroundColor: 'rgba(15, 23, 42, 0.55)',
  backdropFilter: 'blur(3px)',
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
  zIndex: 1000,
  padding: '16px',
  boxSizing: 'border-box',
};
const modalStyle = {
  backgroundColor: '#ffffff',
  borderRadius: '12px',
  width: '100%',
  maxWidth: '500px',
  maxHeight: '90vh',
  overflowY: 'auto',
  padding: '24px',
  boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.15)',
  fontFamily: 'system-ui, -apple-system, sans-serif',
};
const headerStyle = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  borderBottom: '1px solid #e2e8f0',
  paddingBottom: '12px',
};
const closeBtnStyle = {
  background: 'none',
  border: 'none',
  fontSize: '1.2rem',
  cursor: 'pointer',
  color: '#64748b',
};
const formStyle = { marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '12px' };
const gridStyle = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' };
const errorStyle = {
  padding: '8px 10px',
  borderRadius: '6px',
  backgroundColor: '#fee2e2',
  color: '#991b1b',
  fontSize: '0.85rem',
};
const labelStyle = {
  display: 'block',
  fontSize: '0.72rem',
  fontWeight: '700',
  textTransform: 'uppercase',
  color: '#64748b',
  letterSpacing: '0.04em',
  marginBottom: '3px',
};
const valueStyle = {
  margin: '2px 0 0 0',
  fontSize: '0.92rem',
  fontWeight: '500',
  color: '#1e293b',
};
const inputStyle = {
  width: '100%',
  padding: '8px 10px',
  borderRadius: '6px',
  border: '1px solid #cbd5e1',
  fontSize: '0.9rem',
  outline: 'none',
  boxSizing: 'border-box',
  fontFamily: 'inherit',
};
const actionsStyle = {
  marginTop: '20px',
  display: 'flex',
  justifyContent: 'flex-end',
  gap: '8px',
  borderTop: '1px solid #e2e8f0',
  paddingTop: '16px',
  flexWrap: 'wrap',
};