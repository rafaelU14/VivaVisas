import { useEffect, useState } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { getUsers } from '../../services/userService';
import UserModal from './UserModal';
import '../Clients/ClientsView.css';

export default function UsersView() {
  const { token } = useAuth();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchUsers() {
      setIsLoading(true);
      setError('');
      try {
        const data = await getUsers({
          token,
          page: 1,
          limit: 20,
          search,
          signal: controller.signal,
        });
        setUsers(data.usuarios || data.data || data.users || []);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }
      } finally {
        setIsLoading(false);
      }
    }

    fetchUsers();
    return () => controller.abort();
  }, [token, search, refreshKey]);

  return (
    <section className="panel-card">
      <div className="panel-header">
        <h2 className="panel-title">Gestión de Usuarios y Asesores</h2>
        <div className="panel-actions">
          <input
            type="search"
            className="panel-input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre o correo..."
          />
          <button
            type="button"
            className="btn-add-client"
            onClick={() => setIsModalOpen(true)}
          >
            + Nuevo usuario
          </button>
        </div>
      </div>

      {error && <div className="panel-error">{error}</div>}

      {isLoading ? (
        <p className="panel-empty">Cargando usuarios...</p>
      ) : users.length === 0 ? (
        <p className="panel-empty">No se encontraron usuarios registrados.</p>
      ) : (
        <div className="table-wrapper">
          <table className="clients-table">
            <thead>
              <tr>
                <th>Nombre</th>
                <th>Correo electrónico</th>
                <th>Rol</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {users.map((item) => (
                <tr key={item.id}>
                  <td className="client-name">{item.nombre}</td>
                  <td>{item.email}</td>
                  <td>{item.role}</td>
                  <td>{item.status ? 'Activo' : 'Inactivo'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <UserModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSaved={() => setRefreshKey((prev) => prev + 1)}
        token={token}
      />
    </section>
  );
}
