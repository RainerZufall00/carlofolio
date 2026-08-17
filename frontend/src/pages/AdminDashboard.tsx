import React, { useEffect, useState } from 'react';
import api from '../api';
import { UserPlus, Edit2, Trash2, Check, X } from 'lucide-react';

interface User {
  id: number;
  username: string;
  is_admin: boolean;
  role: string;
  parent_id?: number;
  child_name?: string;
}

const AdminDashboard = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [newUser, setNewUser] = useState({ username: '', password: '', role: 'parent' });

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    const res = await api.get('/admin/users');
    setUsers(res.data);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.post('/admin/users', { ...newUser, is_admin: newUser.role === 'admin' });
      setNewUser({ username: '', password: '', role: 'parent' });
      fetchUsers();
    } catch (err) { alert('Fehler beim Erstellen'); }
  };

  const handleUpdateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      await api.put(`/admin/users/${editingUser.id}`, { ...editingUser, is_admin: editingUser.role === 'admin' });
      setEditingUser(null);
      fetchUsers();
    } catch (err) { alert('Fehler beim Update'); }
  };

  const handleDeleteUser = async (id: number) => {
    if (!window.confirm('User wirklich löschen? Alle zugehörigen Daten (auch Großeltern) werden entfernt!')) return;
    try {
      await api.delete(`/admin/users/${id}`);
      fetchUsers();
    } catch (err) { alert('Fehler beim Löschen'); }
  };

  return (
    <div className="container">
      <div className="flex-between" style={{ marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0 }}>System-Admin: Eltern-Accounts verwalten</h1>
          <p className="text-muted">Lege hier die Accounts für die Eltern (Manager) an.</p>
        </div>
        {!editingUser && (
          <button className="btn btn-primary" onClick={() => setEditingUser({ id: 0, username: '', role: 'parent', is_admin: false } as any)}>
            <UserPlus size={18} /> Neuer Account
          </button>
        )}
      </div>

      {editingUser && (
        <div className="card">
          <h3 className="card-title">{editingUser.id === 0 ? 'Neuen Account anlegen' : 'Account bearbeiten'}</h3>
          <form onSubmit={editingUser.id === 0 ? handleCreateUser : handleUpdateUser} className="grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', alignItems: 'end' }}>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label>Benutzername</label>
              <input type="text" value={editingUser.username || newUser.username} onChange={e => editingUser.id === 0 ? setNewUser({...newUser, username: e.target.value}) : setEditingUser({...editingUser, username: e.target.value})} required />
            </div>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label>Passwort {editingUser.id !== 0 && '(leer lassen für keine Änderung)'}</label>
              <input type="password" onChange={e => editingUser.id === 0 ? setNewUser({...newUser, password: e.target.value}) : setEditingUser({...editingUser, password: e.target.value} as any)} required={editingUser.id === 0} />
            </div>
            <div className="input-group" style={{ marginBottom: 0 }}>
              <label>Rolle</label>
              <select value={editingUser.id === 0 ? newUser.role : editingUser.role} onChange={e => editingUser.id === 0 ? setNewUser({...newUser, role: e.target.value}) : setEditingUser({...editingUser, role: e.target.value})}>
                  <option value="parent">Elternteil (Manager)</option>
                  <option value="admin">System-Admin</option>
              </select>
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
              <th>ID</th>
              <th>Benutzername</th>
              <th>Rolle</th>
              <th>Verwaltet von</th>
              <th>Aktionen</th>
            </tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td>{u.id}</td>
                <td style={{ fontWeight: 600 }}>{u.username}</td>
                <td>
                  {u.role === 'admin' ? <span className="badge" style={{ background: '#fef3c7', color: '#92400e' }}>Admin</span> : 
                   u.role === 'parent' ? <span className="badge" style={{ background: '#dbeafe', color: '#1e40af' }}>Elternteil</span> :
                   <span className="badge" style={{ background: '#f1f5f9', color: '#475569' }}>Großeltern</span>}
                </td>
                <td>
                  {u.parent_id ? users.find(p => p.id === u.parent_id)?.username || `ID: ${u.parent_id}` : '-'}
                </td>
                <td>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-secondary btn-sm" onClick={() => setEditingUser(u)} title="Bearbeiten"><Edit2 size={14} /></button>
                    {u.username !== 'admin' && (
                      <button className="btn btn-secondary btn-sm" onClick={() => handleDeleteUser(u.id)} style={{ color: 'var(--error)' }}><Trash2 size={14} /></button>
                    )}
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

export default AdminDashboard;
