import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { deleteClient, getClients } from '../../services/clientService';
import ClientModal from './ClientModal';
import './ClientsView.css';

export default function ClientsView() {
  const { token, user } = useAuth();
  const [clients, setClients] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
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

  const handleOpenCreate = () => {
    setSelectedClient(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (client) => {
    setSelectedClient(client);
    setIsModalOpen(true);
  };

  const handleConfirmDeactivate = async () => {
    if (!clientToDeactivate) return;

    setIsDeactivating(true);
    setError('');
    try {
      await deleteClient({ token, id: clientToDeactivate.id });
      setClientToDeactivate(null);
      setRefreshKey((prev) => prev + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setIsDeactivating(false);
    }
  };

  return (
    <section className="panel-card">
      <div className="panel-header">
        <h2 className="panel-title">Gestión de Clientes</h2>
        <div className="panel-actions">
          <input
            type="search"
            className="panel-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, correo o identificación..."
          />
          {isAdmin && (
            <button
              type="button"
              className="btn-add-client"
              onClick={handleOpenCreate}
            >
              + Nuevo cliente
            </button>
          )}
        </div>
      </div>

      {error && <div className="panel-error">{error}</div>}

      {isLoading ? (
        <p className="panel-empty">Cargando clientes...</p>
      ) : clients.length === 0 ? (
        <p className="panel-empty">No se encontraron clientes registrados.</p>
      ) : (
        <div className="table-wrapper">
          <table className="clients-table">
            <thead>
              <tr>
                <th>Nombre completo</th>
                <th>Identificación</th>
                <th>Teléfono</th>
                <th>Correo electrónico</th>
                {isAdmin && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {clients.map((client) => (
                <tr key={client.id}>
                  <td className="client-name">
                    {client.nombres} {client.apellidos}
                  </td>
                  <td>{client.identificacion || '—'}</td>
                  <td>{client.telefono}</td>
                  <td>{client.email}</td>
                  {isAdmin && (
                    <td className="client-row-actions">
                      <button
                        type="button"
                        className="btn-table-edit"
                        onClick={() => handleOpenEdit(client)}
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="btn-table-delete"
                        onClick={() => setClientToDeactivate(client)}
                      >
                        Desactivar
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ClientModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={() => setRefreshKey((prev) => prev + 1)}
        initialData={selectedClient}
        token={token}
      />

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
                className="btn-secondary"
                onClick={() => setClientToDeactivate(null)}
                disabled={isDeactivating}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn-add-client"
                onClick={handleConfirmDeactivate}
                disabled={isDeactivating}
              >
                {isDeactivating ? 'Desactivando...' : 'Sí, desactivar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
