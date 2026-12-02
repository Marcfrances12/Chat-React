import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import Navbar from '../components/Navbar';

const EMPTY = { currentPassword: '', newPassword: '', confirm: '' };

export default function ChangePassword() {
  const { user } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);
  const currentRef = useRef(null);

  useEffect(() => {
    currentRef.current?.focus();
  }, []);

  const onChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setDone(false);
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.newPassword !== form.confirm) return setError('Las contraseñas nuevas no coinciden');
    setLoading(true);
    try {
      await api('/auth/password', {
        method: 'PATCH',
        body: { currentPassword: form.currentPassword, newPassword: form.newPassword },
      });
      setForm(EMPTY);
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-shell">
      <Navbar />
      <main className="account">
        <form className="auth-card" onSubmit={onSubmit}>
          <h1>Cambiar contraseña</h1>
          <p className="muted">
            Cuenta: <strong>{user.username}</strong> ({user.role})
          </p>

          <label>
            Contraseña actual
            <input
              ref={currentRef}
              type="password"
              name="currentPassword"
              value={form.currentPassword}
              onChange={onChange}
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            Nueva contraseña
            <input
              type="password"
              name="newPassword"
              value={form.newPassword}
              onChange={onChange}
              minLength={6}
              autoComplete="new-password"
              required
            />
          </label>
          <label>
            Repite la nueva contraseña
            <input
              type="password"
              name="confirm"
              value={form.confirm}
              onChange={onChange}
              minLength={6}
              autoComplete="new-password"
              required
            />
          </label>

          {error && <div className="error">{error}</div>}
          {done && <div className="success">Contraseña cambiada. Se ha guardado cifrada.</div>}

          <button className="btn primary" disabled={loading}>
            {loading ? 'Guardando…' : 'Guardar contraseña'}
          </button>
        </form>
      </main>
    </div>
  );
}
