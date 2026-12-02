import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const { connected } = useSocket();

  return (
    <header className="navbar">
      <Link to="/xat" className="brand">
        💬 Chat Interno
      </Link>
      <nav>
        <NavLink to="/xat" end={false}>
          Chat
        </NavLink>
        {isAdmin && <NavLink to="/admin">Dashboard</NavLink>}
      </nav>
      <div className="navbar-user">
        <span className={`conn ${connected ? 'on' : 'off'}`} title={connected ? 'Conectado' : 'Desconectado'} />
        <span className="avatar sm">{user.username[0].toUpperCase()}</span>
        <span className="username">{user.username}</span>
        {isAdmin && <span className={`badge ${user.role === 'superadmin' ? 'super' : ''}`}>{user.role}</span>}
        <NavLink to="/cuenta" className="btn ghost" title="Cambiar contraseña">
          🔑
        </NavLink>
        <button className="btn ghost" onClick={logout}>
          Salir
        </button>
      </div>
    </header>
  );
}
