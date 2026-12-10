import { useEffect, useState } from 'react';
import { createUser } from '../../services/userService';
import '../Clients/ClientModal.css';

const INITIAL_FORM = {
  nombre: '',
  email: '',
  password: '',
  role: 'ADVISOR',
};

export default function UserModal({ isOpen, onClose, onSaved, token }) {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setFormData(INITIAL_FORM);
    setFieldErrors({});
    setServerError('');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (serverError) {
      setServerError('');
    }
  };

  const validateForm = () => {
    const errors = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!formData.nombre.trim()) {
      errors.nombre = 'El nombre es obligatorio.';
    }
    if (!formData.email.trim()) {
      errors.email = 'El correo electrónico es obligatorio.';
    } else if (!emailRegex.test(formData.email.trim())) {
      errors.email = 'Ingresa un correo electrónico válido.';
    }
    if (!formData.password || formData.password.length < 6) {
      errors.password = 'La contraseña debe tener al menos 6 caracteres.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      await createUser({
        token,
        payload: {
          nombre: formData.nombre.trim(),
          email: formData.email.trim(),
          password: formData.password,
          role: formData.role,
        },
      });
      onSaved();
      onClose();
    } catch (err) {
      setServerError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="client-modal-backdrop" onClick={onClose}>
      <div
        className="client-modal-card"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="client-modal-header">
          <h3>Nuevo usuario</h3>
          <button
            type="button"
            className="client-modal-close"
            onClick={onClose}
            aria-label="Cerrar"
          >
            ✕
          </button>
        </div>

        {serverError && <div className="client-modal-alert">{serverError}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="client-form-group">
            <label htmlFor="nombre">Nombre completo</label>
            <input
              id="nombre"
              name="nombre"
              type="text"
              value={formData.nombre}
              onChange={handleChange}
              disabled={isSubmitting}
              className={fieldErrors.nombre ? 'input-error' : ''}
            />
            {fieldErrors.nombre && (
              <span className="client-field-error">{fieldErrors.nombre}</span>
            )}
          </div>

          <div className="client-form-group">
            <label htmlFor="email">Correo electrónico</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="correo@dominio.com"
              value={formData.email}
              onChange={handleChange}
              disabled={isSubmitting}
              className={fieldErrors.email ? 'input-error' : ''}
            />
            {fieldErrors.email && (
              <span className="client-field-error">{fieldErrors.email}</span>
            )}
          </div>

          <div className="client-form-grid">
            <div className="client-form-group">
              <label htmlFor="password">Contraseña</label>
              <input
                id="password"
                name="password"
                type="password"
                placeholder="Mínimo 6 caracteres"
                value={formData.password}
                onChange={handleChange}
                disabled={isSubmitting}
                className={fieldErrors.password ? 'input-error' : ''}
              />
              {fieldErrors.password && (
                <span className="client-field-error">{fieldErrors.password}</span>
              )}
            </div>

            <div className="client-form-group">
              <label htmlFor="role">Rol</label>
              <select
                id="role"
                name="role"
                value={formData.role}
                onChange={handleChange}
                disabled={isSubmitting}
              >
                <option value="ADVISOR">Asesor (ADVISOR)</option>
                <option value="ADMIN">Administrador (ADMIN)</option>
              </select>
            </div>
          </div>

          <div className="client-modal-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={onClose}
              disabled={isSubmitting}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn-primary"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Guardando...' : 'Crear usuario'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
