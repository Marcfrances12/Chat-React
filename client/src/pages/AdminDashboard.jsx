import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import Navbar from '../components/Navbar';

const fmt = (d) => new Date(d).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });

export default function AdminDashboard() {
  const { user: me, isSuperadmin } = useAuth();
  const { socket } = useSocket();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [s, u, m] = await Promise.all([api('/admin/stats'), api('/admin/users'), api('/admin/messages')]);
      setStats(s);
      setUsers(u.users);
      setMessages(m.messages);
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Refresco automático cuando hay actividad en tiempo real
  useEffect(() => {
    if (!socket) return;
    const events = ['message:new', 'user:online', 'user:offline', 'users:changed', 'messages:read'];
    events.forEach((e) => socket.on(e, load));
    return () => events.forEach((e) => socket.off(e, load));
  }, [socket, load]);

  const updateUser = async (id, body) => {
    try {
      await api(`/admin/users/${id}`, { method: 'PATCH', body });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteUser = async (u) => {
    if (!window.confirm(`¿Seguro que quieres eliminar a ${u.username} y todos sus mensajes? No se puede deshacer.`)) return;
    try {
      await api(`/admin/users/${u.id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteMessage = async (id) => {
    if (!window.confirm('¿Eliminar este mensaje?')) return;
    try {
      await api(`/admin/messages/${id}`, { method: 'DELETE' });
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  const cards = stats && [
    ['Usuarios', stats.totalUsers, `${stats.activeUsers} activos · ${stats.admins} admins`],
    ['En línea ahora', stats.onlineUsers, 'conectados por socket'],
    ['Mensajes', stats.totalMessages, `${stats.generalMessages} general · ${stats.privateMessages} privados`],
    ['Últimas 24 h', stats.last24h, 'mensajes enviados'],
    ['No vistos', stats.unread, 'mensajes privados pendientes'],
  ];

  return (
    <div className="app-shell">
      <Navbar />
      <main className="admin">
        <h1>Panel de administrador</h1>
        {error && <div className="error">{error}</div>}

        {cards && (
          <div className="stat-grid">
            {cards.map(([label, value, hint]) => (
              <div className="stat" key={label}>
                <div className="stat-label">{label}</div>
                <div className="stat-value">{value}</div>
                <div className="muted small">{hint}</div>
              </div>
            ))}
          </div>
        )}

        {stats?.topSenders?.length > 0 && (
          <section className="card">
            <h2>Usuarios más activos</h2>
            <div className="bars">
              {stats.topSenders.map((t) => (
                <div className="bar-row" key={t.id}>
                  <span className="bar-label">{t.username}</span>
                  <div className="bar-track">
                    <div className="bar" style={{ width: `${(t.count / stats.topSenders[0].count) * 100}%` }} />
                  </div>
                  <span className="bar-value">{t.count}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        <section className="card">
          <h2>Usuarios</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Usuario</th>
                  <th>Correo</th>
                  <th>Rol</th>
                  <th>Estat</th>
                  <th>Mensajes</th>
                  <th>Alta</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const self = u.id === me.id;
                  // Mismas reglas que el servidor: al superadmin no se le toca, y solo
                  // un superadmin gestiona a otros administradores y cambia roles.
                  const canManage = !self && u.role !== 'superadmin' && (isSuperadmin || u.role === 'user');
                  return (
                    <tr key={u.id} className={u.active ? '' : 'inactive'}>
                      <td>
                        <span className={`dot ${u.online ? 'online' : ''}`} /> {u.username}
                        {self && <span className="muted small"> (tú)</span>}
                      </td>
                      <td>{u.email}</td>
                      <td>
                        {u.role === 'superadmin' ? (
                          <span className="badge super">superadmin</span>
                        ) : (
                          <select
                            value={u.role}
                            disabled={!canManage || !isSuperadmin}
                            title={isSuperadmin ? '' : 'Solo un superadmin puede cambiar roles'}
                            onChange={(e) => updateUser(u.id, { role: e.target.value })}
                          >
                            <option value="user">usuario</option>
                            <option value="admin">admin</option>
                          </select>
                        )}
                      </td>
                      <td>{u.active ? 'Activo' : 'Desactivado'}</td>
                      <td>{u.messages}</td>
                      <td>{fmt(u.createdAt)}</td>
                      <td className="actions">
                        {canManage && (
                          <>
                            <button className="btn small" onClick={() => updateUser(u.id, { active: !u.active })}>
                              {u.active ? 'Desactivar' : 'Activar'}
                            </button>
                            <button className="btn small danger" onClick={() => deleteUser(u)}>
                              Eliminar
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <h2>Últimos mensajes</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>De</th>
                  <th>Para</th>
                  <th>Mensaje</th>
                  <th>Visto</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {messages.map((m) => (
                  <tr key={m.id}>
                    <td className="nowrap">{fmt(m.createdAt)}</td>
                    <td>{m.from}</td>
                    <td>{m.to ?? <span className="pill">General</span>}</td>
                    <td className="msg-cell">
                      {m.image && (
                        <a href={m.image} target="_blank" rel="noreferrer">
                          📷 Imagen
                        </a>
                      )}{' '}
                      {m.content}
                    </td>
                    <td>{m.to ? (m.read ? '✓✓' : '✓') : '—'}</td>
                    <td>
                      <button className="btn small danger" onClick={() => deleteMessage(m.id)}>
                        Eliminar
                      </button>
                    </td>
                  </tr>
                ))}
                {messages.length === 0 && (
                  <tr>
                    <td colSpan={6} className="muted">
                      Todavía no hay mensajes
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}
