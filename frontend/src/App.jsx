import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from '../context/AuthContext';
import Login from '../components/Auth/Login';
import ProtectedRoute from './components/Auth/ProtectedRouted';
import RoleRoute from './components/Auth/RoleRoute';
import AdminLayout from './components/Layout/AdminLayout';
import Dashboard from './components/Dashboard/Dashboard';
import CalendarView from './components/Calendar/CalendarView';
import ClientsView from './components/Clients/ClientsView';
import AvailabilityView from './components/Availability/AvailabilityView';
import UsersView from './components/Users/UsersView';

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<AdminLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/calendario" element={<CalendarView />} />
            <Route path="/clientes" element={<ClientsView />} />
            <Route path="/disponibilidad" element={<AvailabilityView />} />
            <Route element={<RoleRoute allowedRoles={['ADMIN']} />}>
              <Route path="/usuarios" element={<UsersView />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </AuthProvider>
  );
}
