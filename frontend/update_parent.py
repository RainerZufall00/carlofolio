import re

with open('/home/matze/carlofolio/frontend/src/pages/ParentDashboard.tsx', 'r') as f:
    content = f.read()

# 1. Update interfaces
content = content.replace("""interface Investment {""", """interface Child {
  id: number;
  name: string;
}

interface Investment {""")
content = content.replace("""active: boolean;""", """active: boolean;
  child_id?: number;""")

# 2. Update state variables
content = content.replace("""const [newInv, setNewInv] = useState({ etf_ticker: '', custom_name: '', amount: 100, type: 'recurring', start_date: '', buy_day: 1 });
  const [childName, setChildName] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);""", """const [newInv, setNewInv] = useState({ etf_ticker: '', custom_name: '', amount: 100, type: 'recurring', start_date: '', buy_day: 1, child_id: '' });
  const [children, setChildren] = useState<Child[]>([]);
  const [newChildName, setNewChildName] = useState('');
  const [isEditingName, setIsEditingName] = useState(false);""")

# 3. Update fetch logic
content = content.replace("""const fetchMe = async () => {
    const res = await api.get('/users/me');
    const name = res.data.child_name || '';
    setChildName(name);
    if (!name) setIsEditingName(true);
  };""", """const fetchMe = async () => {
    try {
        const res = await api.get('/parent/children');
        setChildren(res.data);
        if (res.data.length === 0) setIsEditingName(true);
    } catch (e) {}
  };""")

# 4. Update handleUpdateChildName to handleCreateChild
content = content.replace("""const handleUpdateChildName = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put('/parent/settings', { username: '', password: '', child_name: childName });
      showMsg('Name des Kindes gespeichert!');
      setIsEditingName(false);
    } catch (err) { showMsg('Fehler beim Speichern', 'error'); }
  };""", """const handleCreateChild = async (e: React.FormEvent) => {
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
  };""")

# 5. Update handleAddInvestment to include child_id
content = content.replace("""start_date: new Date(newInv.start_date).toISOString()""", """start_date: new Date(newInv.start_date).toISOString(),
        child_id: newInv.child_id ? parseInt(newInv.child_id) : null""")
content = content.replace("""setNewInv({ etf_ticker: '', custom_name: '', amount: 100, type: 'recurring', start_date: '', buy_day: 1 });""", """setNewInv({ etf_ticker: '', custom_name: '', amount: 100, type: 'recurring', start_date: '', buy_day: 1, child_id: '' });""")

# 6. Update Render of Selected User (Portfolio view)
portfolio_old = """<h1 style={{ margin: 0 }}>Anlagen von {selectedUser.display_names || selectedUser.username}</h1>
            <p className="text-muted">Verwalte hier Sparpläne und Einmalanlagen für {childName || 'dein Kind'}.</p>"""
portfolio_new = """<h1 style={{ margin: 0 }}>Anlagen von {selectedUser.display_names || selectedUser.username}</h1>
            <p className="text-muted">Verwalte hier Sparpläne und Einmalanlagen für deine Kinder.</p>"""
content = content.replace(portfolio_old, portfolio_new)

# Add child selection in the form
form_old = """<div className="input-group">
                <label>Typ</label>"""
form_new = """<div className="input-group">
                <label>Für welches Kind?</label>
                <select value={newInv.child_id} onChange={e => setNewInv({...newInv, child_id: e.target.value})} required>
                  <option value="" disabled>Bitte wählen...</option>
                  {children.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="input-group">
                <label>Typ</label>"""
content = content.replace(form_old, form_new)

# Add child name in the table
table_head_old = """<th>Ticker/ISIN</th>
                  <th>Typ</th>"""
table_head_new = """<th>Kind</th>
                  <th>Ticker/ISIN</th>
                  <th>Typ</th>"""
content = content.replace(table_head_old, table_head_new)

table_row_old = """<td><span className="badge badge-blue" title={inv.etf_ticker}>{inv.custom_name || inv.etf_ticker}</span></td>"""
table_row_new = """<td>{children.find(c => c.id === inv.child_id)?.name || '-'}</td>
                    <td><span className="badge badge-blue" title={inv.etf_ticker}>{inv.custom_name || inv.etf_ticker}</span></td>"""
content = content.replace(table_row_old, table_row_new)

# 7. Update Main ParentDashboard View
header_old = """{childName && !isEditingName && (
              <span className="badge" style={{ background: 'var(--primary)', color: 'white', padding: '0.4rem 0.8rem', borderRadius: '20px', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Baby size={14} /> Portfolio für {childName}
              </span>
            )}
          </div>
          <p className="text-muted">Hier verwaltest du die Depots der Großeltern für die Zukunft von {childName || 'deinem Kind'}.</p>
        </div>
        
        {!isEditingName && (
          <button className="btn btn-secondary btn-sm" onClick={() => setIsEditingName(true)}>
            <Settings size={14} /> Name ändern
          </button>
        )}"""
header_new = """{children.length > 0 && (
              <span className="badge" style={{ background: 'var(--primary)', color: 'white', padding: '0.4rem 0.8rem', borderRadius: '20px', fontSize: '0.875rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Baby size={14} /> {children.length} Kinder
              </span>
            )}
          </div>
          <p className="text-muted">Hier verwaltest du die Depots der Großeltern für die Zukunft deiner Kinder.</p>
        </div>
        
        <button className="btn btn-secondary btn-sm" onClick={() => setIsEditingName(!isEditingName)}>
            {isEditingName ? 'Schließen' : <><Settings size={14} /> Kinder verwalten</>}
        </button>"""
content = content.replace(header_old, header_new)

editing_old = """{isEditingName && (
        <div className="card" style={{ marginBottom: '2.5rem', maxWidth: '500px', borderLeft: '4px solid var(--primary)' }}>
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Baby size={20} color="var(--primary)" /> 
            {childName ? 'Name des Kindes anpassen' : 'Für wen wird das Portfolio angelegt?'}
          </h3>
          <p className="text-muted" style={{ fontSize: '0.875rem', marginBottom: '1.5rem' }}>
            Der Name wird in den Dashboards der Großeltern angezeigt (z.B. "Mias Depot").
          </p>
          <form onSubmit={handleUpdateChildName} style={{ display: 'flex', gap: '1rem', alignItems: 'flex-end' }}>
              <div className="input-group" style={{ marginBottom: 0, flex: 1 }}>
                <label>Vorname des Kindes</label>
                <input type="text" value={childName} onChange={e => setChildName(e.target.value)} placeholder="z.B. Mia" required />
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button type="submit" className="btn btn-primary">Speichern</button>
                {childName && <button type="button" className="btn btn-secondary" onClick={() => setIsEditingName(false)}>Abbrechen</button>}
              </div>
          </form>
        </div>
      )}"""
editing_new = """{isEditingName && (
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
      )}"""
content = content.replace(editing_old, editing_new)

with open('/home/matze/carlofolio/frontend/src/pages/ParentDashboard.tsx', 'w') as f:
    f.write(content)
