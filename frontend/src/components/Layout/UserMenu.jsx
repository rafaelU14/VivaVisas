import { useState } from 'react';

export default function UserMenu({ user, onLogout }) {
  const [isOpen, setIsOpen] = useState(false);
  const name = user?.nombre || user?.email || '';
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();

  return (
    <div
      className="user-menu"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setIsOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setIsOpen(false);
      }}
    >
      <button
        type="button"
        className="user-trigger"
        aria-label={`Cuenta de ${name}`}
        aria-expanded={isOpen}
        title={name}
        onClick={(e) => {
          e.currentTarget.focus(); // Safari no enfoca los botones al hacer clic
          setIsOpen((open) => !open);
        }}
      >
        {initials}
      </button>

      {isOpen && (
        <div className="user-panel">
          <p>
            <strong>{name}</strong>
            {user?.role && <small>{user.role === 'ADMIN' ? 'Administrador' : user.role}</small>}
          </p>
          <button type="button" className="user-logout" onClick={onLogout} onMouseDown={(e) => e.preventDefault()}>
            <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
            Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}
