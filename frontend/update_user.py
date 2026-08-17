import re

with open('/home/matze/carlofolio/frontend/src/pages/UserDashboard.tsx', 'r') as f:
    content = f.read()

# Update interfaces
interfaces_old = """interface DashboardData {
  child_name: string | null;
  display_names: string | null;
  total_invested: number;
  current_value: number;
  returns_abs: number;
  returns_pct: number;
  assets: AssetStats[];
  transactions: Transaction[];
  chart_data: any[];
}"""

interfaces_new = """interface PortfolioData {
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
}"""
content = content.replace(interfaces_old, interfaces_new)

# Update state and active portfolio
state_old = """const [selectedAsset, setSelectedAsset] = useState<string>('TOTAL');"""
state_new = """const [selectedAsset, setSelectedAsset] = useState<string>('TOTAL');
  const [selectedChildId, setSelectedChildId] = useState<number | 'OVERALL'>('OVERALL');

  const activePortfolio = data ? (selectedChildId === 'OVERALL' ? data.overall : data.children.find(c => c.child_id === selectedChildId) || data.overall) : null;
"""
content = content.replace(state_old, state_new)

# Update getFilteredChartData
filter_old = """const getFilteredChartData = () => {
    if (!data.chart_data.length) return [];
    let filtered = [...data.chart_data];"""
filter_new = """const getFilteredChartData = () => {
    if (!activePortfolio || !activePortfolio.chart_data.length) return [];
    let filtered = [...activePortfolio.chart_data];"""
content = content.replace(filter_old, filter_new)

# Update getEtfName
etf_name_old = """const getEtfName = (ticker: string) => {
    const asset = data.assets.find(a => a.etf_ticker === ticker);"""
etf_name_new = """const getEtfName = (ticker: string) => {
    if (!activePortfolio) return ticker;
    const asset = activePortfolio.assets.find((a: AssetStats) => a.etf_ticker === ticker);"""
content = content.replace(etf_name_old, etf_name_new)

# Update currentViewStats
stats_old = """const currentViewStats = selectedAsset === 'TOTAL' 
    ? { invested: data.total_invested, value: data.current_value, r_abs: data.returns_abs, r_pct: data.returns_pct }
    : { 
        invested: data.assets.find(a => a.etf_ticker === selectedAsset)?.total_invested || 0,
        value: data.assets.find(a => a.etf_ticker === selectedAsset)?.current_value || 0,
        r_abs: data.assets.find(a => a.etf_ticker === selectedAsset)?.returns_abs || 0,
        r_pct: data.assets.find(a => a.etf_ticker === selectedAsset)?.returns_pct || 0
      };

  const title = data.child_name ? `${data.child_name}s Depot` : 'Mein Depot';
  const subtitle = data.display_names ? `Übersicht über die Anlage von ${data.display_names}` : 'Übersicht über deine Anlagen und Performance.';"""

stats_new = """if (!activePortfolio) return null;
  const currentViewStats = selectedAsset === 'TOTAL' 
    ? { invested: activePortfolio.total_invested, value: activePortfolio.current_value, r_abs: activePortfolio.returns_abs, r_pct: activePortfolio.returns_pct }
    : { 
        invested: activePortfolio.assets.find((a: AssetStats) => a.etf_ticker === selectedAsset)?.total_invested || 0,
        value: activePortfolio.assets.find((a: AssetStats) => a.etf_ticker === selectedAsset)?.current_value || 0,
        r_abs: activePortfolio.assets.find((a: AssetStats) => a.etf_ticker === selectedAsset)?.returns_abs || 0,
        r_pct: activePortfolio.assets.find((a: AssetStats) => a.etf_ticker === selectedAsset)?.returns_pct || 0
      };

  const title = activePortfolio.child_name ? `${activePortfolio.child_name}s Depot` : 'Gesamt-Portfolio';
  const subtitle = data.display_names ? `Anlagen von ${data.display_names}` : 'Übersicht über deine Anlagen.';"""
content = content.replace(stats_old, stats_new)

# Update rendering of tabs and data references
# Replace `data.assets` with `activePortfolio.assets` and `data.transactions` with `activePortfolio.transactions`
# Except where we define the top level tabs
tabs_old = """<div className="flex-between" style={{ marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0 }}>{title}</h1>
          <p className="text-muted">{subtitle}</p>
        </div>
        <div className="tabs">
          <div className={`tab ${selectedAsset === 'TOTAL' ? 'active' : ''}`} onClick={() => setSelectedAsset('TOTAL')}>Gesamt</div>
          {data.assets.map(a => (
            <div key={a.etf_ticker} className={`tab ${selectedAsset === a.etf_ticker ? 'active' : ''}`} onClick={() => setSelectedAsset(a.etf_ticker)}>
              {a.etf_name || a.etf_ticker}
            </div>
          ))}
        </div>
      </div>"""

tabs_new = """<div className="flex-between" style={{ marginBottom: '2rem' }}>
        <div>
          <h1 style={{ margin: 0 }}>{title}</h1>
          <p className="text-muted">{subtitle}</p>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
            {data.children.length > 0 && (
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
      </div>"""
content = content.replace(tabs_old, tabs_new)

content = content.replace("data.assets.length", "activePortfolio.assets.length")
content = content.replace("data.transactions", "activePortfolio.transactions")
content = content.replace("data.assets.map", "activePortfolio.assets.map")
content = content.replace("data.current_value", "activePortfolio.current_value")

with open('/home/matze/carlofolio/frontend/src/pages/UserDashboard.tsx', 'w') as f:
    f.write(content)
