import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import AppointmentsProvider from '../../appointments/AppointmentsProvider';
import UserMenu from './UserMenu';
import './AdminLayout.css';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const navItems = [
    { to: '/dashboard', label: 'Hoy' },
    { to: '/calendario', label: 'Calendario' },
    { to: '/clientes', label: 'Clientes' },
    { to: '/disponibilidad', label: 'Disponibilidad' },
    ...(user?.role === 'ADMIN' ? [{ to: '/usuarios', label: 'Usuarios' }] : []),
  ];

  return (
    <div className="admin-layout">
      <header className="admin-header">
        <div className="brand">
          Viva<span>Viajes</span>
        </div>
        <nav className="top-nav">
          {navItems.map((item) => (
            <NavLink key={item.to} to={item.to} className="top-link">
              {item.label}
            </NavLink>
          ))}
        </nav>
        <button
          type="button"
          className="vv-btn vv-btn--inverted"
          onClick={() => navigate('/calendario', { state: { newAppointment: true } })}
        >
          + Nueva cita
        </button>
        <UserMenu user={user} onLogout={logout} />
      </header>

      <main className="admin-content">
        <AppointmentsProvider>
          <Outlet />
        </AppointmentsProvider>
      </main>
    </div>
  );
}
