import { useEffect, useState } from 'react';
import { getCountries, getCountryCallingCode } from 'libphonenumber-js';
import { createClient, updateClient } from '../../services/clientService';
import './ClientModal.css';

const regionNames = new Intl.DisplayNames(['es'], { type: 'region' });

const COUNTRY_OPTIONS = getCountries()
  .map((code) => ({
    code,
    name: regionNames.of(code) || code,
    dialCode: getCountryCallingCode(code),
  }))
  .sort((a, b) => a.name.localeCompare(b.name, 'es'))
  .map((country) => ({
    code: country.code,
    label: `${country.name} (+${country.dialCode})`,
  }));

const INITIAL_FORM = {
  nombres: '',
  apellidos: '',
  identificacion: '',
  countryCode: 'EC',
  telefono: '',
  email: '',
};

export default function ClientModal({
  isOpen,
  onClose,
  onSaved,
  initialData,
  token,
}) {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCountryOpen, setIsCountryOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');

  const isEditing = Boolean(initialData?.id);

  const selectedCountry =
    COUNTRY_OPTIONS.find((c) => c.code === formData.countryCode) ||
    COUNTRY_OPTIONS[0];

  const filteredCountries = COUNTRY_OPTIONS.filter((country) =>
    country.label.toLowerCase().includes(countrySearch.trim().toLowerCase())
  );

  useEffect(() => {
    if (!isOpen) return;
    setFieldErrors({});
    setServerError('');
    setIsCountryOpen(false);
    setCountrySearch('');
    if (initialData) {
      setFormData({
        nombres: initialData.nombres || '',
        apellidos: initialData.apellidos || '',
        identificacion: initialData.identificacion || '',
        countryCode: 'EC',
        telefono: initialData.telefono || '',
        email: initialData.email || '',
      });
    } else {
      setFormData(INITIAL_FORM);
    }
  }, [isOpen, initialData]);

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

    if (!formData.nombres.trim()) {
      errors.nombres = 'Los nombres son obligatorios.';
    }
    if (!formData.apellidos.trim()) {
      errors.apellidos = 'Los apellidos son obligatorios.';
    }
    if (!formData.email.trim()) {
      errors.email = 'El correo electrónico es obligatorio.';
    } else if (!emailRegex.test(formData.email.trim())) {
      errors.email = 'Ingresa un correo electrónico válido.';
    }
    if (!formData.telefono.trim()) {
      errors.telefono = 'El teléfono es obligatorio.';
    }
    if (
      formData.identificacion.trim() &&
      !/^[a-zA-Z0-9-]{5,20}$/.test(formData.identificacion.trim())
    ) {
      errors.identificacion = 'Debe tener entre 5 y 20 caracteres alfanuméricos.';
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
      const payload = {
        nombres: formData.nombres.trim(),
        apellidos: formData.apellidos.trim(),
        email: formData.email.trim(),
        telefono: formData.telefono.trim(),
        countryCode: formData.countryCode,
        identificacion: formData.identificacion.trim() || undefined,
      };

      if (isEditing) {
        await updateClient({ token, id: initialData.id, payload });
      } else {
        await createClient({ token, payload });
      }

      onSaved();
      onClose();
    } catch (err) {
      setServerError(err.message);
      if (err.field) {
        setFieldErrors((prev) => ({ ...prev, [err.field]: err.message }));
      }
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
          <h3>{isEditing ? 'Editar cliente' : 'Nuevo cliente'}</h3>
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
          <div className="client-form-grid">
            <div className="client-form-group">
              <label htmlFor="nombres">Nombres</label>
              <input
                id="nombres"
                name="nombres"
                type="text"
                value={formData.nombres}
                onChange={handleChange}
                disabled={isSubmitting}
                className={fieldErrors.nombres ? 'input-error' : ''}
              />
              {fieldErrors.nombres && (
                <span className="client-field-error">{fieldErrors.nombres}</span>
              )}
            </div>

            <div className="client-form-group">
              <label htmlFor="apellidos">Apellidos</label>
              <input
                id="apellidos"
                name="apellidos"
                type="text"
                value={formData.apellidos}
                onChange={handleChange}
                disabled={isSubmitting}
                className={fieldErrors.apellidos ? 'input-error' : ''}
              />
              {fieldErrors.apellidos && (
                <span className="client-field-error">{fieldErrors.apellidos}</span>
              )}
            </div>
          </div>

          <div className="client-form-group">
            <label htmlFor="identificacion">Identificación / Pasaporte</label>
            <input
              id="identificacion"
              name="identificacion"
              type="text"
              placeholder="Número de documento o pasaporte"
              value={formData.identificacion}
              onChange={handleChange}
              disabled={isSubmitting}
              className={fieldErrors.identificacion ? 'input-error' : ''}
            />
            {fieldErrors.identificacion && (
              <span className="client-field-error">
                {fieldErrors.identificacion}
              </span>
            )}
          </div>

          <div className="client-form-grid">
            <div className="client-form-group">
              <label>País</label>
              <div className="country-selector">
                <button
                  type="button"
                  className="country-selector-trigger"
                  onClick={() => setIsCountryOpen((prev) => !prev)}
                  disabled={isSubmitting}
                >
                  <span className="country-selector-text">
                    {selectedCountry?.label}
                  </span>
                  <span className="country-selector-arrow">▾</span>
                </button>

                {isCountryOpen && (
                  <div className="country-dropdown">
                    <input
                      type="text"
                      className="country-search-input"
                      placeholder="Buscar país..."
                      value={countrySearch}
                      onChange={(e) => setCountrySearch(e.target.value)}
                      autoFocus
                    />
                    <ul className="country-options-list">
                      {filteredCountries.length === 0 ? (
                        <li className="country-option-empty">Sin resultados</li>
                      ) : (
                        filteredCountries.map((country) => (
                          <li key={country.code}>
                            <button
                              type="button"
                              className={`country-option-btn ${
                                country.code === formData.countryCode ? 'selected' : ''
                              }`}
                              onClick={() => {
                                setFormData((prev) => ({
                                  ...prev,
                                  countryCode: country.code,
                                }));
                                setIsCountryOpen(false);
                                setCountrySearch('');
                              }}
                            >
                              {country.label}
                            </button>
                          </li>
                        ))
                      )}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            <div className="client-form-group">
              <label htmlFor="telefono">Teléfono</label>
              <input
                id="telefono"
                name="telefono"
                type="tel"
                placeholder=""
                value={formData.telefono}
                onChange={handleChange}
                disabled={isSubmitting}
                className={fieldErrors.telefono ? 'input-error' : ''}
              />
              {fieldErrors.telefono && (
                <span className="client-field-error">{fieldErrors.telefono}</span>
              )}
            </div>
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
              {isSubmitting
                ? 'Guardando...'
                : isEditing
                  ? 'Guardar cambios'
                  : 'Crear cliente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
