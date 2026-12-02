import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: '', email: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const usernameRef = useRef(null);

  useEffect(() => {
    usernameRef.current?.focus();
  }, []);

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirm) {
      setError('Las contraseñas no coinciden');
      return;
    }
    setLoading(true);
    try {
      await register(form.username, form.email, form.password);
      navigate('/xat');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={onSubmit}>
        <div className="auth-logo">💬</div>
        <h1>Crea una cuenta</h1>
        <p className="muted">Únete al chat de la empresa</p>

        <label>
          Nombre de usuario
          <input
            ref={usernameRef}
            name="username"
            value={form.username}
            onChange={onChange}
            minLength={3}
            maxLength={30}
            autoComplete="username"
            required
          />
        </label>
        <label>
          Correo electrónico
          <input type="email" name="email" value={form.email} onChange={onChange} autoComplete="email" required />
        </label>
        <label>
          Contraseña
          <input
            type="password"
            name="password"
            value={form.password}
            onChange={onChange}
            minLength={6}
            autoComplete="new-password"
            required
          />
        </label>
        <label>
          Repite la contraseña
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

        <button className="btn primary" disabled={loading}>
          {loading ? 'Creando cuenta…' : 'Registrarse'}
        </button>
        <p className="muted small">
          ¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link>
        </p>
      </form>
    </div>
  );
}
