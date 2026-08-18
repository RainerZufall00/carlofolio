import React, { useState } from 'react';
import api from '../api';
import { UserPlus, ShieldAlert } from 'lucide-react';

interface SetupProps {
    onSetupComplete: (user: any) => void;
}

const Setup: React.FC<SetupProps> = ({ onSetupComplete }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [setupToken, setSetupToken] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSetup = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            // Create the admin user. The server requires the out-of-band SETUP_TOKEN.
            const res = await api.post('/setup', { username, password }, {
                headers: { 'X-Setup-Token': setupToken }
            });

            // Log the new admin in immediately
            const formData = new URLSearchParams();
            formData.append('username', username);
            formData.append('password', password);

            const loginRes = await api.post('/token', formData, {
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
            });
            localStorage.setItem('token', loginRes.data.access_token);

            onSetupComplete(res.data);

        } catch (err: any) {
            setError(err.response?.data?.detail || 'Fehler bei der Einrichtung. Bitte versuche es erneut.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="container" style={{ maxWidth: '400px', marginTop: '10vh' }}>
            <div className="card">
                <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
                    <ShieldAlert size={48} color="var(--primary)" style={{ marginBottom: '1rem' }} />
                    <h1 style={{ margin: 0 }}>Willkommen bei CarloFolio</h1>
                    <p className="text-muted" style={{ marginTop: '0.5rem' }}>Ersteinrichtung der Datenbank</p>
                </div>

                <p style={{ fontSize: '0.9rem', marginBottom: '1.5rem', lineHeight: 1.5 }}>
                    Es wurden noch keine Benutzer in der Datenbank gefunden. Bitte lege hier deinen System-Administrator Account an.
                </p>

                {error && <div className="error-text" style={{ marginBottom: '1rem', padding: '0.75rem', background: '#fef2f2', borderRadius: '4px', border: '1px solid #fecaca' }}>{error}</div>}

                <form onSubmit={handleSetup}>
                    <div className="input-group">
                        <label>Admin Benutzername</label>
                        <input
                            type="text"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            placeholder="z.B. admin"
                            required
                            autoFocus
                        />
                    </div>
                    <div className="input-group">
                        <label>Passwort</label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Sicheres Passwort wählen"
                            required
                        />
                    </div>
                    <div className="input-group">
                        <label>Setup-Token <span className="text-muted">(aus der .env des Servers)</span></label>
                        <input
                            type="password"
                            value={setupToken}
                            onChange={(e) => setSetupToken(e.target.value)}
                            placeholder="Wert von SETUP_TOKEN"
                            required
                        />
                    </div>
                    <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '1rem', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem' }} disabled={loading}>
                        <UserPlus size={18} /> {loading ? 'Richte ein...' : 'Administrator erstellen'}
                    </button>
                </form>
            </div>
        </div>
    );
};

export default Setup;