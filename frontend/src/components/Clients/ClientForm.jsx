import { useState } from 'react';
import { hasFlag } from 'country-flag-icons';
import * as Flags from 'country-flag-icons/react/3x2';
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
} from 'libphonenumber-js';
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

function CountryFlag({ code, className = 'country-flag-icon' }) {
  const isoCode = (code || '').toUpperCase();
  if (!isoCode || !hasFlag(isoCode)) {
    return (
      <span className="country-flag-fallback" aria-hidden="true">
        {isoCode || '—'}
      </span>
    );
  }
  const FlagIcon = Flags[isoCode];
  return <FlagIcon className={className} title={isoCode} />;
}

function extractNationalPhone(rawPhone, countryHint) {
  if (!rawPhone) return '';
  const parsed = parsePhoneNumberFromString(rawPhone, countryHint);
  return parsed?.nationalNumber || rawPhone;
}

function toForm(client) {
  if (!client) return INITIAL_FORM;
  const countryHint = client.countryCode || client.country || undefined;
  const parsed = parsePhoneNumberFromString(client.telefono || '', countryHint);
  const resolvedCountry = client.countryCode || client.country || parsed?.country || 'EC';

  return {
    nombres: client.nombres || '',
    apellidos: client.apellidos || '',
    identificacion: client.identificacion || '',
    countryCode: resolvedCountry,
    telefono: extractNationalPhone(client.telefono || '', resolvedCountry),
    email: client.email || '',
  };
}

export default function ClientForm({ initialData, token, readOnly, onSaved, onDiscard, onDirtyChange }) {
  const [formData, setFormData] = useState(() => toForm(initialData));
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isCountryOpen, setIsCountryOpen] = useState(false);
  const [countrySearch, setCountrySearch] = useState('');
  const locked = readOnly || isSubmitting;

  const isEditing = Boolean(initialData?.id);

  const selectedCountry =
    COUNTRY_OPTIONS.find((c) => c.code === formData.countryCode) ||
    COUNTRY_OPTIONS[0];

  const filteredCountries = COUNTRY_OPTIONS.filter((country) =>
    country.label.toLowerCase().includes(countrySearch.trim().toLowerCase())
  );

  // Aviso solamente: nunca bloquea el guardado
  const dialCode = getCountryCallingCode(formData.countryCode);
  const typed = formData.telefono.replace(/[^+\d]/g, '');
  const phoneMismatch = typed.startsWith('+') && typed.length > 4 && !typed.startsWith(`+${dialCode}`);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    onDirtyChange(true);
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

      let created = null;
      if (isEditing) {
        await updateClient({ token, id: initialData.id, payload });
      } else {
        created = await createClient({ token, payload });
      }

      onDirtyChange(false);
      onSaved(created);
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
    <div className="client-detail">
      <h2>{isEditing ? `${initialData.nombres} ${initialData.apellidos}` : 'Nuevo cliente'}</h2>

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
                disabled={locked}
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
                disabled={locked}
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
              disabled={locked}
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
                  disabled={locked}
                >
                  <span className="country-selector-text">
                    <CountryFlag code={selectedCountry?.code} />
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
                                onDirtyChange(true);
                                setIsCountryOpen(false);
                                setCountrySearch('');
                              }}
                            >
                              <CountryFlag code={country.code} />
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
                disabled={locked}
                className={fieldErrors.telefono ? 'input-error' : ''}
              />
              {fieldErrors.telefono && (
                <span className="client-field-error">{fieldErrors.telefono}</span>
              )}
            </div>
          </div>

          {phoneMismatch && (
            <p className="phone-warning" role="status">
              ⚠ El número no empieza con +{dialCode}, el prefijo del país elegido. Revísalo antes de guardar.
            </p>
          )}

          <div className="client-form-group">
            <label htmlFor="email">Correo electrónico</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="correo@dominio.com"
              value={formData.email}
              onChange={handleChange}
              disabled={locked}
              className={fieldErrors.email ? 'input-error' : ''}
            />
            {fieldErrors.email && (
              <span className="client-field-error">{fieldErrors.email}</span>
            )}
          </div>

          {!readOnly && (
            <div className="client-modal-actions">
              <button type="button" className="vv-btn vv-btn--quiet" onClick={onDiscard} disabled={isSubmitting}>
                {isEditing ? 'Descartar cambios' : 'Descartar'}
              </button>
              <button type="submit" className="vv-btn vv-btn--primary" disabled={isSubmitting}>
                {isSubmitting ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear cliente'}
              </button>
            </div>
          )}
        </form>
    </div>
  );
}