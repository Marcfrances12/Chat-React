import { useState } from 'react';
import { NavLink } from 'react-router-dom';

export default function Users({ users, activeId, generalUnread }) {
  const [filter, setFilter] = useState('');

  const visible = users
    .filter((u) => u.username.toLowerCase().includes(filter.toLowerCase()))
    // Primero los que tienen mensajes pendientes, después los conectados
    .sort((a, b) => (b.unread > 0) - (a.unread > 0) || b.online - a.online || a.username.localeCompare(b.username));

  const onlineCount = users.filter((u) => u.online).length;

  return (
    <aside className="users">
      <NavLink to="/xat" end className={({ isActive }) => `user-item ${isActive ? 'active' : ''}`}>
        <span className="avatar channel">#</span>
        <span className="user-name">General</span>
        {generalUnread > 0 && <span className="unread">{generalUnread}</span>}
      </NavLink>

      <div className="users-title">
        Compañeros <span className="muted small">({onlineCount} en línea)</span>
      </div>
      <input
        className="users-search"
        placeholder="Buscar usuarios…"
        value={filter}
        onChange={(e) => setFilter(e.target.value)}
      />

      <ul>
        {visible.map((u) => (
          <li key={u.id}>
            <NavLink
              to={`/xat/${u.id}`}
              className={({ isActive }) => `user-item ${isActive ? 'active' : ''} ${u.unread ? 'has-unread' : ''}`}
            >
              <span className="avatar">
                {u.username[0].toUpperCase()}
                <span className={`status ${u.online ? 'online' : ''}`} />
              </span>
              <span className="user-name">
                {u.username}
                {u.role !== 'user' && <span className={`badge tiny ${u.role === 'superadmin' ? 'super' : ''}`}>{u.role}</span>}
              </span>
              {u.unread > 0 && <span className="unread">{u.unread}</span>}
            </NavLink>
          </li>
        ))}
        {visible.length === 0 && <li className="muted small pad">Ningún usuario encontrado</li>}
      </ul>
    </aside>
  );
}
