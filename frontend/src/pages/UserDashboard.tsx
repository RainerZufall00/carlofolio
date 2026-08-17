import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../api';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { TrendingUp, Wallet, PieChart, ArrowUpRight, ArrowDownRight, Clock, Filter, Baby, ArrowLeft } from 'lucide-react';

interface AssetStats {
  etf_ticker: string;
  etf_name: string;
  total_invested: number;
  current_value: number;
  total_shares: number;
  returns_abs: number;
  returns_pct: number;
  current_price: number;
}

interface Transaction {
  id: number;
  date: string;
  amount_invested: number;
  shares_bought: number;
  price_per_share: number;
  etf_ticker: string;
}

interface PortfolioData {
  child_name: string | null;
  child_id: number | null;
  total_invested: number;
  current_value: number;
  returns_abs: number;
  returns_pct: number;
  assets: AssetStats[];
  transactions: Transaction[];
  chart_data: any[];
}

interface DashboardData {
  display_names: string | null;
  overall: PortfolioData;
  children: PortfolioData[];
}

const UserDashboard = () => {
  const { id } = useParams<{ id: string }>();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [timeframe, setTimeframe] = useState<'1D' | '1M' | '1Y' | 'MAX'>('MAX');
  const [selectedAsset, setSelectedAsset] = useState<string>('TOTAL');
  const [selectedChildId, setSelectedChildId] = useState<number | 'OVERALL'>('OVERALL');

  const activePortfolio = data ? (selectedChildId === 'OVERALL' ? data.overall : data.children.find(c => c.child_id === selectedChildId) || data.overall) : null;


  useEffect(() => {
    fetchDashboard();
  }, [id]);

  const fetchDashboard = async () => {
    try {
      const endpoint = id ? `/parent/dashboard/${id}` : '/dashboard';
      const res = await api.get(endpoint);
      setData(res.data);
      if (res.data && res.data.children && res.data.children.length === 1) {
          setSelectedChildId(res.data.children[0].child_id);
      }
    } catch (err) {
      setError('Fehler beim Laden der Daten.');
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="container">Lade Depot-Daten...</div>;
  if (error) return <div className="container card error-text">{error}</div>;
  if (!data) return null;

  const getFilteredChartData = () => {
    if (!activePortfolio || !activePortfolio.chart_data.length) return [];
    let filtered = [...activePortfolio.chart_data];
    const now = new Date();
    
    if (timeframe === '1M') {
      const monthAgo = new Date();
      monthAgo.setMonth(now.getMonth() - 1);
      filtered = filtered.filter(p => new Date(pointToDate(p.date)) >= monthAgo);
    } else if (timeframe === '1Y') {
      const yearAgo = new Date();
      yearAgo.setFullYear(now.getFullYear() - 1);
      filtered = filtered.filter(p => new Date(pointToDate(p.date)) >= yearAgo);
    } else if (timeframe === '1D') {
        // Just show last 2 points if available
        filtered = filtered.slice(-2);
    }
    
    return filtered.map(p => ({
        ...p,
        displayValue: selectedAsset === 'TOTAL' ? p.total : p[selectedAsset] || 0
    }));
  };

  const pointToDate = (d: string) => d;

  const getEtfName = (ticker: string) => {
    if (!activePortfolio) return ticker;
    const asset = activePortfolio.assets.find((a: AssetStats) => a.etf_ticker === ticker);
    return asset?.etf_name && asset.etf_name !== ticker ? asset.etf_name : ticker;
  };

  if (!activePortfolio) return null;
  const currentViewStats = selectedAsset === 'TOTAL' 
    ? { invested: activePortfolio.total_invested, value: activePortfolio.current_value, r_abs: activePortfolio.returns_abs, r_pct: activePortfolio.returns_pct }
    : { 
        invested: activePortfolio.assets.find((a: AssetStats) => a.etf_ticker === selectedAsset)?.total_invested || 0,
        value: activePortfolio.assets.find((a: AssetStats) => a.etf_ticker === selectedAsset)?.current_value || 0,
        r_abs: activePortfolio.assets.find((a: AssetStats) => a.etf_ticker === selectedAsset)?.returns_abs || 0,
        r_pct: activePortfolio.assets.find((a: AssetStats) => a.etf_ticker === selectedAsset)?.returns_pct || 0
      };

  const title = activePortfolio.child_name ? `${activePortfolio.child_name}s Depot` : 'Gesamt-Portfolio';
  const subtitle = data.display_names ? `Anlagen von ${data.display_names}` : 'Übersicht über deine Anlagen.';

  return (
    <div className="container">
      {id && (
        <div style={{ marginBottom: '1rem' }}>
          <Link to="/parent" className="btn btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
            <ArrowLeft size={16} /> Zurück zur Familien-Verwaltung
          </Link>
        </div>
      )}
      <div className="flex-between" style={{ marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0 }}>{title}</h1>
          <p className="text-muted">{subtitle}</p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
            {data.children.length > 1 && (
            <div className="tabs" style={{ marginBottom: 0 }}>
                <div className={`tab ${selectedChildId === 'OVERALL' ? 'active' : ''}`} onClick={() => { setSelectedChildId('OVERALL'); setSelectedAsset('TOTAL'); }}>Alle</div>
                {data.children.map(c => (
                <div key={c.child_id} className={`tab ${selectedChildId === c.child_id ? 'active' : ''}`} onClick={() => { setSelectedChildId(c.child_id!); setSelectedAsset('TOTAL'); }}>
                    {c.child_name}
                </div>
                ))}
            </div>
            )}
            <div className="tabs" style={{ marginBottom: 0 }}>
            <div className={`tab ${selectedAsset === 'TOTAL' ? 'active' : ''}`} onClick={() => setSelectedAsset('TOTAL')}>Alle Assets</div>
            {activePortfolio.assets.map((a: AssetStats) => (
                <div key={a.etf_ticker} className={`tab ${selectedAsset === a.etf_ticker ? 'active' : ''}`} onClick={() => setSelectedAsset(a.etf_ticker)}>
                {a.etf_name || a.etf_ticker}
                </div>
            ))}
            </div>
        </div>
      </div>
      
      <div className="grid">
        <div className="card stat-card">
          <div className="stat-label flex-between">Eingezahlt <Wallet size={16} /></div>
          <div className="stat-value">{currentViewStats.invested.toLocaleString('de-DE')} €</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label flex-between">Aktueller Wert <TrendingUp size={16} /></div>
          <div className="stat-value">{currentViewStats.value.toLocaleString('de-DE')} €</div>
        </div>
        <div className="card stat-card">
          <div className="stat-label flex-between">Gesamtrendite <PieChart size={16} /></div>
          <div className={`stat-value ${currentViewStats.r_abs >= 0 ? 'success-text' : 'error-text'}`} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {currentViewStats.r_abs.toLocaleString('de-DE')} €
            <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>
                ({currentViewStats.r_pct > 0 ? '+' : ''}{currentViewStats.r_pct}%)
            </span>
          </div>
        </div>
        <div className="card stat-card">
          <div className="stat-label flex-between">Assets <Baby size={16} /></div>
          <div className="stat-value">{selectedAsset === 'TOTAL' ? activePortfolio.assets.length : '1'}</div>
        </div>
      </div>

      <div className="card" style={{ paddingBottom: '3rem' }}>
        <div className="flex-between" style={{ marginBottom: '1.5rem' }}>
          <h3 className="card-title" style={{ marginBottom: 0 }}>Portfolio Verlauf</h3>
          <div className="tabs" style={{ marginBottom: 0 }}>
            {['1D', '1M', '1Y', 'MAX'].map(tf => (
              <div key={tf} className={`tab ${timeframe === tf ? 'active' : ''}`} onClick={() => setTimeframe(tf as any)}>{tf}</div>
            ))}
          </div>
        </div>
        <div style={{ height: '350px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={getFilteredChartData()}>
                <defs>
                <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--primary)" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="var(--primary)" stopOpacity={0}/>
                </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis 
                    dataKey="date" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{fontSize: 10, fill: '#64748b'}} 
                    dy={10}
                    tickFormatter={(str) => {
                        try {
                            const d = new Date(str);
                            if (isNaN(d.getTime())) return str;
                            return d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' });
                        } catch(e) {
                            return str;
                        }
                    }}
                    minTickGap={30}
                />
                <YAxis axisLine={false} tickLine={false} tick={{fontSize: 12, fill: '#64748b'}} tickFormatter={(val) => `${val}€`} />
                <Tooltip 
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    formatter={(val: any) => [`${val.toLocaleString('de-DE')} €`, selectedAsset === 'TOTAL' ? 'Gesamtwert' : selectedAsset]}
                />
                <Area type="monotone" dataKey="displayValue" stroke="var(--primary)" strokeWidth={3} fillOpacity={1} fill="url(#colorValue)" />
            </AreaChart>
            </ResponsiveContainer>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <div className="card">
            <h3 className="card-title"><Clock size={18} /> Letzte Transaktionen</h3>
            <div className="table-responsive">
                <table>
                <thead>
                    <tr>
                    <th>Datum</th>
                    <th>Asset</th>
                    <th>Investiert</th>
                    <th>Kurs</th>
                    <th>Anteile</th>
                    </tr>
                </thead>
                <tbody>
                    {[...activePortfolio.transactions].reverse().slice(0, 10).map(t => (
                    <tr key={t.id}>
                        <td>{new Date(t.date).toLocaleDateString('de-DE')}</td>
                        <td><span className="badge badge-blue" title={t.etf_ticker}>{getEtfName(t.etf_ticker)}</span></td>
                        <td>{t.amount_invested.toLocaleString('de-DE')} €</td>
                        <td>{t.price_per_share.toLocaleString('de-DE')} €</td>
                        <td>{t.shares_bought.toFixed(4)}</td>
                    </tr>
                    ))}
                </tbody>
                </table>
            </div>
        </div>

        <div className="card">
            <h3 className="card-title"><Filter size={18} /> Asset Verteilung</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                {activePortfolio.assets.map(a => (
                    <div key={a.etf_ticker} style={{ padding: '0.75rem', borderRadius: '8px', background: '#f8fafc', border: '1px solid var(--border)' }}>
                        <div className="flex-between" style={{ marginBottom: '0.5rem' }}>
                            <span style={{ fontWeight: 700 }} title={a.etf_ticker}>{a.etf_name || a.etf_ticker}</span>
                            <span className={a.returns_abs >= 0 ? 'success-text' : 'error-text'}>{a.returns_pct}%</span>
                        </div>
                        <div className="flex-between" style={{ fontSize: '0.875rem' }}>
                            <span className="text-muted">{a.total_shares.toFixed(2)} Stück</span>
                            <span style={{ fontWeight: 600 }}>{a.current_value.toLocaleString('de-DE')} €</span>
                        </div>
                        <div style={{ marginTop: '0.75rem', height: '4px', background: '#e2e8f0', borderRadius: '2px', overflow: 'hidden' }}>
                            <div style={{ height: '100%', background: 'var(--primary)', width: `${(a.current_value / activePortfolio.current_value) * 100}%` }}></div>
                        </div>
                    </div>
                ))}
            </div>
        </div>
      </div>
    </div>
  );
};

export default UserDashboard;
