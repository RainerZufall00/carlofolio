import React, { useEffect, useState } from 'react';
import api from '../api';
import { Link } from 'react-router-dom';
import { UserPlus, Settings, Edit2, Trash2, Check, X, Plus, TrendingUp, ArrowLeft, Eye, Baby } from 'lucide-react';

interface Child {
  id: number;
  name: string;
}

interface Investment {
  id: number;
  etf_ticker: string;
  custom_name?: string;
  amount: number;
  start_date: string;
  type: 'recurring' | 'one_time';
  buy_day: number;
  active: boolean;
  child_id?: number;
}

interface User {
  id: number;
  username: string;
  display_names: string;
  is_admin: boolean;
  role: string;
  parent_id?: number;
  child_name?: string;
  investments: Investment[];
}

const ParentDashboard = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [newUser, setNewUser] = useState({ username: '', password: '', display_names: '' });
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [newInv, setNewInv] = useState({ etf_ticker: '', custom_name: '', amount: 100, type: 'recurring', start_date: '', buy_day: 1, child_id: '' });
  const [children, setChildren] = useState<Child[]>([]);
  const [newChildName, setNewChildName] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);
  const [message, setMessage] = useState<{ text: string, type: 'success' | 'error' } | null>(null);

  const showMsg = (text: string, type: 'success' | 'error' = 'success') => {
    setMessage({ text, type });
    setTimeout(() => setMessage(null), 4000);
  };

  useEffect(() => {
    fetchMe();
    fetchUsers();
  }, []);

  const fetchMe = async () => {
    try {
        const res = await api.get('/parent/children');
        setChildren(res.data);
        if (res.data.length === 0) setIsEditingName(true);
    } catch (e) {}
  };

  const handleCreateChild = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChildName) return;
    try {
      await api.post('/parent/children', { name: newChildName });
      setNewChildName('');
      setIsEditingName(false);
      fetchMe();
      showMsg('Kind erfolgreich hinzugefügt!');
    } catch (err) { showMsg('Fehler beim Speichern', 'error'); }
  };
  
  const handleDeleteChild = async (id: number) => {
      if (!window.confirm('Kind wirklich löschen?')) return;
      try {
          await api.delete(`/parent/children/${id}`);
          fetchMe();
          showMsg('Kind gelöscht.');
      } catch (err) { showMsg('Fehler', 'error'); }
  };

  const fetchUsers = async () => {
    const res = await api.get('/parent/grandparents');
    setUsers(res.data);
    if (selectedUser) {
        const updated = res.data.find((u: User) => u.id === selectedUser.id);
        if (updated) setSelectedUser(updated);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/parent/grandparents', newUser);
      setNewUser({ username: '', password: '', display_names: '' });
      setEditingUser(null);
      fetchUsers();
      showMsg('Großeltern-Account erfolgreich angelegt!');
    } catch (err) { showMsg('Fehler beim Erstellen des Accounts', 'error'); }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      await api.put(`/parent/grandparents/${editingUser.id}`, editingUser);
      setEditingUser(null);
      fetchUsers();
      showMsg('Account-Details aktualisiert!');
    } catch (err) { showMsg('Fehler beim Update', 'error'); }
  };

  const handleDeleteUser = async (id: number) => {
    if (!window.confirm('User wirklich löschen?')) return;
    try {
      await api.delete(`/parent/grandparents/${id}`);
      fetchUsers();
      showMsg('Account gelöscht.');
    } catch (err) { showMsg('Fehler beim Löschen', 'error'); }
  };

  const handleAddInvestment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    try {
      await api.post('/parent/investments', {
        ...newInv,
        user_id: selectedUser.id,
        start_date: new Date(newInv.start_date).toISOString(),
        child_id: newInv.child_id ? parseInt(newInv.child_id) : null
      });
      setNewInv({ etf_ticker: '', custom_name: '', amount: 100, type: 'recurring', start_date: '', buy_day: 1, child_id: '' });
      fetchUsers();
      showMsg('Anlage erfolgreich hinzugefügt!');
    } catch (err) { showMsg('Fehler beim Hinzufügen der Anlage', 'error'); }
  };

  const handleDeleteInvestment = async (id: number) => {
    try {
      await api.delete(`/parent/investments/${id}`);
      fetchUsers();
      showMsg('Anlage entfernt.');
    } catch (err) { showMsg('Fehler beim Löschen der Anlage', 'error'); }
  };

  if (selectedUser) {
    return (
      <div className="container">
        {message && (
          <div className={`message ${message.type}`} style={{ 
            padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', 
            background: message.type === 'success' ? '#f0fdf4' : '#fef2f2',
            color: message.type === 'success' ? '#166534' : '#991b1b',
            border: `1px solid ${message.type === 'success' ? '#bbf7d0' : '#fecaca'}`
          }}>
            {message.text}
          </div>
        )}
        <button className="btn btn-secondary btn-sm" onClick={() => setSelectedUser(null)} style={{ marginBottom: '1rem' }}>
          <ArrowLeft size={16} /> Zurück zur Übersicht
        </button>
        
        <div className="flex-between" style={{ marginBottom: '2rem' }}>
          <div>
            <h1 style={{ margin: 0 }}>Anlagen von {selectedUser.display_names || selectedUser.username}</h1>
            <p className="text-muted">Verwalte hier Sparpläne und Einmalanlagen für deine Kinder.</p>
          </div>
        </div>

        <div className="grid" style={{ gridTemplateColumns: '1fr 2fr' }}>
          <div className="card">
            <h3 className="card-title"><Plus size={18} /> Neue Anlage hinzufügen</h3>
            <form onSubmit={handleAddInvestment}>
              <div className="input-group">
                <label>ETF Ticker oder ISIN</label>
                <input type="text" value={newInv.etf_ticker} onChange={e => setNewInv({...newInv, etf_ticker: e.target.value.toUpperCase()})} placeholder="z.B. IE00B3RBWM25" required />
              </div>
              <div className="input-group">
                <label>Anzeigename (Optional)</label>
                <input type="text" value={newInv.custom_name} onChange={e => setNewInv({...newInv, custom_name: e.target.value})} placeholder="z.B. MSCI World ETF" />
              </div>
              <div className="input-group">
                <label>Für welches Kind?</label>
                <select value={newInv.child_id} onChange={e => setNewInv({...newInv, child_id: e.target.value})} required>
                  <option value="" disabled>Bitte wählen...</option>
                  {children.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="input-group">
                <label>Typ</label>
                <select value={newInv.type} onChange={e => setNewInv({...newInv, type: e.target.value as any})}>
                  <option value="recurring">Monatlicher Sparplan</option>
                  <option value="one_time">Einmalanlage</option>
                </select>
              </div>
              <div className="input-group">
                <label>Betrag (€)</label>
                <input type="number" value={newInv.amount} onChange={e => setNewInv({...newInv, amount: parseFloat(e.target.value)})} required />
              </div>
              {newInv.type === 'recurring' && (
                <div className="input-group">
                  <label>Kauftag im Monat (1-28)</label>
                  <input type="number" min="1" max="28" value={newInv.buy_day} onChange={e => setNewInv({...newInv, buy_day: parseInt(e.target.value)})} required />
                </div>
              )}
              <div className="input-group">
                <label>{newInv.type === 'recurring' ? 'Startdatum' : 'Kaufdatum'}</label>
                <input type="date" value={newInv.start_date} onChange={e => setNewInv({...newInv, start_date: e.target.value})} required />
              </div>
              <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>Anlage Speichern</button>
            </form>
          </div>

          <div className="card">
            <h3 className="card-title"><TrendingUp size={18} /> Aktive Anlagen</h3>
            <div className="table-responsive">
              <table>
                <thead>
                  <tr>
                    <th>Kind</th>
                    <th>Ticker/ISIN</th>
                    <th>Typ</th>
                    <th>Betrag</th>
                    <th>Tag/Datum</th>
                    <th>Status</th>
                    <th>Aktion</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedUser.investments && selectedUser.investments.map(inv => (
                    <tr key={inv.id}>
                      <td>{children.find(c => c.id === inv.child_id)?.name || '-'}</td>
                      <td><span className="badge badge-blue" title={inv.etf_ticker}>{inv.custom_name || inv.etf_ticker}</span></td>
                      <td>{inv.type === 'recurring' ? 'Sparplan' : 'Einmal'}</td>
                      <td>{inv.amount}€</td>
                      <td>{inv.type === 'recurring' ? `Jeden ${inv.buy_day}.` : new Date(inv.start_date).toLocaleDateString()}</td>
                      <td>{inv.active ? <Check size={16} color="green" /> : <X size={16} color="gray" />}</td>
                      <td>
                        <button className="btn btn-secondary btn-sm" onClick={() => handleDeleteInvestment(inv.id)} style={{ color: 'var(--error)' }}><Trash2 size={14} /></button>
                      </td>
                    </tr>
                  ))}
                  {(!selectedUser.investments || selectedUser.investments.length === 0) && (
                    <tr><td colSpan={6} style={{ textAlign: 'center', padding: '2rem' }}>Keine Anlagen gefunden.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container">
      {message && (
        <div className={`message ${message.type}`} style={{ 
          padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', 
          background: message.type === 'success' ? '#f0fdf4' : '#fef2f2',
          color: message.type === 'success' ? '#166534' : '#991b1b',
          border: `1px solid ${message.type === 'success' ? '#bbf7d0' : '#fecaca'}`
        }}>
          {message.text}
        </div>
      )}

      <div className="flex-between" style={{ marginBottom: '2.5rem', alignItems: 'flex-start' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.5rem' }}>
            <h1 style={{ margin: 0 }}>Familien-Verwaltung</h1>
            {children.length > 0 && (
              <span className="badge" style={{ background: 'var(--primary)', color: 'white', padding: '0.4rem 0.8rem', borderRadius: '20px', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Baby size={14} /> {children.length} Kinder
              </span>
            )}
          </div>
          <p className="text-muted">Hier verwaltest du die Depots der Großeltern für die Zukunft deiner Kinder.</p>
        </div>
        
        <button className="btn btn-secondary btn-sm" onClick={() => setIsEditingName(!isEditingName)}>
            {isEditingName ? 'Schließen' : <><Settings size={14} /> Kinder verwalten</>}
        </button>
      </div>

      {isEditingName && (
        <div className="card" style={{ marginBottom: '2.5rem', maxWidth: '500px', borderLeft: '4px solid var(--primary)' }}>
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Baby size={20} color="var(--primary)" /> 
            Kinder verwalten
          </h3>
          {children.length > 0 && (
              <ul style={{ paddingLeft: '1.2rem', marginBottom: '1.5rem' }}>
                  {children.map(c => (
                      <li key={c.id} style={{ marginBottom: '0.5rem', display: 'flex', justifyContent: 'space-between' }}>
                          {c.name}
                          <button onClick={() => handleDeleteChild(c.id)} className="btn btn-sm" style={{ color: 'var(--error)', padding: '0 0.5rem' }}><Trash2 size={14}/></button>
                      </li>
                  ))}
              </ul>
          )}
          <form onSubmit={handleCreateChild} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
              <div className="input-group" style={{ marginBottom: 0, flex: 1 }}>
                <label>Weiteres Kind hinzufügen</label>
                <input type="text" value={newChildName} onChange={e => setNewChildName(e.target.value)} placeholder="Vorname" required />
              </div>
              <button type="submit" className="btn btn-primary">Hinzufügen</button>
          </form>
        </div>
      )}

      <div className="flex-between" style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Großeltern Accounts</h2>
        {!editingUser && (
          <button className="btn btn-primary" onClick={() => setEditingUser({ id: 0, username: '', display_names: '', is_admin: false, role: 'grandparent', investments: [] } as any)}>
            <UserPlus size={18} /> Neuer Account
          </button>
        )}
      </div>

      {editingUser && (
        <div className="card">
          <h3 className="card-title">{editingUser.id === 0 ? 'Neuen Account anlegen' : 'Account bearbeiten'}</h3>
          <form onSubmit={editingUser.id === 0 ? handleCreateUser : handleUpdateUser} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', alignItems: 'end' }}>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label>Login-Name</label>
              <input type="text" value={editingUser.username || newUser.username} onChange={e => editingUser.id === 0 ? setNewUser({...newUser, username: e.target.value}) : setEditingUser({...editingUser, username: e.target.value})} required />
            </div>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label>Passwort {editingUser.id !== 0 && '(leer lassen für keine Änderung)'}</label>
              <input type="password" onChange={e => editingUser.id === 0 ? setNewUser({...newUser, password: e.target.value}) : setEditingUser({...editingUser, password: e.target.value} as any)} required={editingUser.id === 0} />
            </div>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label>Anzeigenamen der Großeltern</label>
              <input type="text" value={editingUser.display_names || newUser.display_names} onChange={e => editingUser.id === 0 ? setNewUser({...newUser, display_names: e.target.value}) : setEditingUser({...editingUser, display_names: e.target.value})} placeholder="z.B. Oma Erna & Opa Willi" />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button type="submit" className="btn btn-primary">Speichern</button>
              <button type="button" className="btn btn-secondary" onClick={() => setEditingUser(null)}>Abbrechen</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Login-Name</th>
              <th>Anzeigenamen</th>
              <th>Anlagen</th>
              <th>Aktionen</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td style={{ fontWeight: 600 }}>{u.username}</td>
                <td>{u.display_names || '-'}</td>
                <td>
                    {u.investments && u.investments.length > 0 ? (
                        <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
                            {Array.from(new Set(u.investments.map(i => i.etf_ticker))).map(ticker => (
                                <span key={ticker} className="badge badge-blue">{ticker}</span>
                            ))}
                        </div>
                    ) : '-'}
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => setSelectedUser(u)} title="Anlagen verwalten"><Settings size={14} /> Portfolio</button>
                    <Link to={`/parent/dashboard/${u.id}`} className="btn btn-secondary btn-sm" title="Dashboard ansehen" style={{ textDecoration: 'none' }}><Eye size={14} /> Dashboard</Link>
                    <button className="btn btn-secondary btn-sm" onClick={() => setEditingUser(u)} title="Profil bearbeiten"><Edit2 size={14} /></button>
                    <button className="btn btn-secondary btn-sm" onClick={() => handleDeleteUser(u.id)} style={{ color: 'var(--error)' }}><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ParentDashboard;
