import React, { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import './App.css';
import api from './api';
import Login from './pages/Login';
import Setup from './pages/Setup';
import AdminDashboard from './pages/AdminDashboard';
import ParentDashboard from './pages/ParentDashboard';
import UserDashboard from './pages/UserDashboard';
import { LogOut, LayoutDashboard, Users, Baby, Heart } from 'lucide-react';

interface User {
  id: number;
  username: string;
  is_admin: boolean;
  role: string;
  parent_id?: number;
  child_name?: string;
}

const Sidebar = ({ user, handleLogout }: { user: User, handleLogout: () => void }) => {
  const location = useLocation();
  
  return (
    <>
      <div className="sidebar">
        <Link to="/" className="sidebar-brand">
          <Baby size={28} color="var(--primary)" strokeWidth={2} />
          CarloFolio
        </Link>
        
        <div className="nav-links">
          {user.role === 'admin' && (
            <Link to="/admin" className={`nav-item ${location.pathname === '/admin' ? 'active' : ''}`}>
              <Users size={20} /> System-Admin
            </Link>
          )}
          {user.role === 'parent' && (
            <Link to="/parent" className={`nav-item ${location.pathname === '/parent' ? 'active' : ''}`}>
              <Heart size={20} /> Familien-Verwaltung
            </Link>
          )}
          {user.role === 'grandparent' && (
            <Link to="/dashboard" className={`nav-item ${location.pathname === '/dashboard' ? 'active' : ''}`}>
              <LayoutDashboard size={20} /> Depot
            </Link>
          )}
        </div>

        <div style={{ marginTop: 'auto', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '1rem' }}>
          <div style={{ padding: '0.5rem 1rem', fontSize: '0.875rem', color: '#94a3b8' }} className="hide-mobile">
            Eingeloggt als <strong style={{ color: 'white' }}>{user.username}</strong>
          </div>
          <button className="nav-item logout-btn" onClick={handleLogout} style={{ background: 'none', border: 'none', width: '100%', cursor: 'pointer' }}>
            <LogOut size={20} /> <span className="hide-mobile">Abmelden</span>
          </button>
        </div>
      </div>
    </>
  );
};

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authMethod, setAuthMethod] = useState<'local' | 'proxy'>('local');
  const [needsSetup, setNeedsSetup] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        // 1. Check server configuration for auth method
        const configRes = await api.get('/config');
        const method = configRes.data.auth_method;
        setAuthMethod(method);
        
        if (configRes.data.needs_setup) {
            setNeedsSetup(true);
            setLoading(false);
            return;
        }

        // 2. Attempt to fetch user
        if (method === 'proxy') {
            // In proxy mode, the backend relies on headers, not our local token
            const res = await api.get('/users/me');
            setUser(res.data);
        } else {
            // In local mode, we need a token
            const token = localStorage.getItem('token');
            if (token) {
                const res = await api.get('/users/me');
                setUser(res.data);
            }
        }
      } catch (err) {
        localStorage.removeItem('token');
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  const handleLogout = () => {
    if (authMethod === 'proxy') {
        alert("Logout wird in diesem Modus von deinem Identity Provider (z.B. Pangolin) verwaltet.");
        // Optional: you could redirect to a Pangolin logout URL here if you know it
    } else {
        localStorage.removeItem('token');
        setUser(null);
    }
  };

  const handleSetupComplete = (newUser: User) => {
      setNeedsSetup(false);
      setUser(newUser);
  };

  if (loading) return <div className="container">Lade Anwendung...</div>;

  if (needsSetup) {
      return (
        <Router>
            <div className="app-layout">
                <main style={{ width: '100%' }}>
                    <Routes>
                        <Route path="*" element={<Setup onSetupComplete={handleSetupComplete} authMethod={authMethod} />} />
                    </Routes>
                </main>
            </div>
        </Router>
      );
  }

  return (
    <Router>
      <div className="app-layout">
        {user && <Sidebar user={user} handleLogout={handleLogout} />}
        <main className={user ? 'main-content' : ''} style={{ width: user ? 'auto' : '100%' }}>
          <Routes>
            <Route path="/login" element={!user ? (authMethod === 'proxy' ? <div className="container card error-text">Zugriff verweigert. Bitte melde dich über den Proxy (Pangolin) an.</div> : <Login onLogin={setUser} />) : <Navigate to={user.role === 'admin' ? "/admin" : user.role === 'parent' ? "/parent" : "/dashboard"} />} />
            
            <Route path="/admin" element={user?.role === 'admin' ? <AdminDashboard /> : <Navigate to="/login" />} />
            
            <Route path="/parent" element={user?.role === 'parent' ? <ParentDashboard /> : <Navigate to="/login" />} />
            
            <Route path="/parent/dashboard/:id" element={user?.role === 'parent' ? <UserDashboard /> : <Navigate to="/login" />} />
            
            <Route path="/dashboard" element={user?.role === 'grandparent' ? <UserDashboard /> : <Navigate to="/login" />} />
            
            <Route path="/" element={<Navigate to="/login" />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
