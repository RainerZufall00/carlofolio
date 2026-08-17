import urllib.request
import json
import urllib.error

def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
    try:
        with urllib.request.urlopen(req, timeout=5) as response:
            return json.loads(response.read().decode())
    except urllib.error.URLError as e:
        print(f"Error fetching {url}: {e}")
        return None

def test():
    print("Testing USDEUR=X")
    data = fetch("https://query1.finance.yahoo.com/v8/finance/chart/USDEUR=X?interval=1d&range=1d")
    if data:
        price = data['chart']['result'][0]['meta']['regularMarketPrice']
        print(f"USDEUR=X price: {price}")
        
    print("Testing EURUSD=X")
    data = fetch("https://query1.finance.yahoo.com/v8/finance/chart/EURUSD=X?interval=1d&range=1d")
    if data:
        price = data['chart']['result'][0]['meta']['regularMarketPrice']
        print(f"EURUSD=X price: {price}")
        
    print("Testing VWRA.L")
    data = fetch("https://query1.finance.yahoo.com/v8/finance/chart/VWRA.L?interval=1d&range=1d")
    if data:
        meta = data['chart']['result'][0]['meta']
        price = meta['regularMarketPrice']
        currency = meta['currency']
        print(f"VWRA.L price: {price} {currency}")
        
test()
