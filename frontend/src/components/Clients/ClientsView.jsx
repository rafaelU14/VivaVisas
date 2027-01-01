import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { deleteClient, getClients } from '../../services/clientService';
import ClientForm from './ClientForm';
import './ClientsView.css';
import './ClientsLayout.css';

export default function ClientsView() {
  const { token, user } = useAuth();
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [selected, setSelected] = useState(null); // cliente, 'new' o null
  const [formVersion, setFormVersion] = useState(0);
  const [notice, setNotice] = useState('');
  const isDirty = useRef(false);
  const [clientToDeactivate, setClientToDeactivate] = useState(null);
  const [isDeactivating, setIsDeactivating] = useState(false);

  const isAdmin = user?.role === 'ADMIN';

  useEffect(() => {
    const controller = new AbortController();

    async function fetchClients() {
      setIsLoading(true);
      setError('');
      try {
        const data = await getClients({
          token,
          page: 1,
          limit: 20,
          search,
          signal: controller.signal,
        });
        setClients(data.data || data.clients || []);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }
      } finally {
        setIsLoading(false);
      }
    }

    fetchClients();
    return () => controller.abort();
  }, [token, search, refreshKey]);

  const select = (next) => {
    if (isDirty.current && !window.confirm('Tienes cambios sin guardar. ¿Descartarlos?')) return;
    isDirty.current = false;
    setNotice('');
    setSelected(next);
    setFormVersion((n) => n + 1);
  };

  const handleSaved = (created) => {
    setNotice(created ? 'Cliente creado.' : 'Cambios guardados.');
    if (created) setSelected(created);
    setRefreshKey((n) => n + 1);
  };

  // Usa la versión más reciente de la lista para el cliente elegido
  const current =
    selected && selected !== 'new' ? clients.find((c) => c.id === selected.id) || selected : null;

  const handleConfirmDeactivate = async () => {
    if (!clientToDeactivate) return;

    setIsDeactivating(true);
    setError('');
    try {
      await deleteClient({ token, id: clientToDeactivate.id });
      setClientToDeactivate(null);
      isDirty.current = false;
      setSelected(null);
      setRefreshKey((prev) => prev + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsDeactivating(false);
    }
  };

  return (
    <div className="clients-layout">
      <section className="vv-card clients-list">
        <h1>Clientes</h1>
        <input
          type="search"
          className="panel-input"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Nombre, correo o identificación"
          aria-label="Buscar cliente"
        />
        {isAdmin && (
          <button type="button" className="vv-btn vv-btn--outline" onClick={() => select('new')}>
            + Nuevo cliente
          </button>
        )}
        {error && <div className="panel-error">{error}</div>}
        {isLoading && clients.length === 0 ? (
          <p className="panel-empty">Cargando clientes...</p>
        ) : clients.length === 0 ? (
          <p className="panel-empty">No se encontraron clientes registrados.</p>
        ) : (
          <ul>
            {clients.map((client) => (
              <li key={client.id}>
                <button
                  type="button"
                  className={`client-item ${current?.id === client.id ? 'selected' : ''}`}
                  onClick={() => select(client)}
                >
                  {client.nombres} {client.apellidos}
                  <small>{client.identificacion || client.email}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="vv-card clients-panel">
        {notice && <p className="clients-notice" role="status">{notice}</p>}
        {selected ? (
          <>
            <ClientForm
              key={`${current?.id ?? 'new'}-${current?.updated_at ?? ''}-${formVersion}`}
              initialData={current}
              token={token}
              readOnly={!isAdmin}
              onSaved={handleSaved}
              onDiscard={() => {
                isDirty.current = false;
                if (selected === 'new') setSelected(null);
                setFormVersion((n) => n + 1);
              }}
              onDirtyChange={(value) => {
                isDirty.current = value;
              }}
            />
            {isAdmin && current && (
              <button type="button" className="vv-btn vv-btn--danger" onClick={() => setClientToDeactivate(current)}>
                Desactivar cliente
              </button>
            )}
          </>
        ) : (
          <p className="panel-empty">Elige un cliente de la lista.</p>
        )}
      </section>

      {clientToDeactivate && (
        <div
          className="client-modal-backdrop"
          onClick={() => !isDeactivating && setClientToDeactivate(null)}
        >
          <div
            className="client-modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className="client-modal-header">
              <h3>Desactivar cliente</h3>
              <button
                type="button"
                className="client-modal-close"
                onClick={() => setClientToDeactivate(null)}
                disabled={isDeactivating}
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>
            <p className="panel-empty">
              ¿Deseas desactivar a{' '}
              <strong>
                {clientToDeactivate.nombres} {clientToDeactivate.apellidos}
              </strong>
              ? El registro no se eliminará de la base de datos.
            </p>
            <div className="client-modal-actions">
              <button
                type="button"
                className="vv-btn vv-btn--quiet"
                onClick={() => setClientToDeactivate(null)}
                disabled={isDeactivating}
              >
                Volver
              </button>
              <button
                type="button"
                className="vv-btn vv-btn--danger-solid"
                onClick={handleConfirmDeactivate}
                disabled={isDeactivating}
              >
                {isDeactivating ? 'Desactivando...' : 'Sí, desactivar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
