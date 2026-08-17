import sys
sys.path.append("/home/matze/carlofolio/backend")
import engine
from datetime import datetime, timedelta

def test_ticker(ticker):
    print(f"Testing {ticker}")
    df, curr = engine.get_yahoo_history_with_currency(ticker, datetime.now() - timedelta(days=20))
    if df is not None:
        print("Currency:", curr)
        print("Last prices:")
        print(df.tail(2))
    else:
        print("No data")

test_ticker("VWRA.L")
test_ticker("V3AA.L")
