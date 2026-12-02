import { Navigate, Route, Routes } from 'react-router-dom';
import Login from './components/Login';
import Register from './components/Register';
import Xat from './components/Xat';
import AdminDashboard from './pages/AdminDashboard';
import ChangePassword from './pages/ChangePassword';
import ProtectedRoute from './components/ProtectedRoute';
import { useAuth } from './context/AuthContext';

export default function App() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/xat" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/xat" replace /> : <Register />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/xat" element={<Xat />} />
        <Route path="/xat/:userId" element={<Xat />} />
        <Route path="/cuenta" element={<ChangePassword />} />
      </Route>
      <Route element={<ProtectedRoute adminOnly />}>
        <Route path="/admin" element={<AdminDashboard />} />
      </Route>
      <Route path="*" element={<Navigate to={user ? '/xat' : '/login'} replace />} />
    </Routes>
  );
}
