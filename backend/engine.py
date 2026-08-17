import pandas as pd
from datetime import datetime, timedelta
from sqlalchemy.orm import Session
import models, schemas
import logging
import requests
import io

logger = logging.getLogger(__name__)

def get_yahoo_headers():
    return {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    }

def isin_to_tickers(isin: str):
    if not isin or len(isin) != 12 or not isin[:2].isalpha():
        return [isin] 
    
    try:
        url = f"https://query2.finance.yahoo.com/v1/finance/search?q={isin}"
        response = requests.get(url, headers=get_yahoo_headers(), timeout=10)
        data = response.json()
        if data.get("quotes"):
            quotes = data["quotes"]
            
            # Priority for exchanges where EUR is the standard currency
            priority = {"XET": 10, "GER": 10, "FRA": 9, "STU": 8, "AMS": 8, "EBS": 8, "MIL": 8, "PAR": 8}
            
            scored_quotes = []
            for q in quotes:
                symbol = q.get("symbol", "")
                exch = q.get("exchange", "")
                p = priority.get(exch, 0)
                
                if symbol.endswith(".DE"): p += 5
                elif symbol.endswith(".F"): p += 4
                elif exch == "LSE": p = 1
                
                scored_quotes.append((p, symbol))
            
            scored_quotes.sort(key=lambda x: x[0], reverse=True)
            return [q[1] for q in scored_quotes]
    except Exception as e:
        logger.error(f"Error resolving ISIN {isin}: {e}")
    return [isin]

def get_etf_name(ticker: str):
    try:
        url = f"https://query2.finance.yahoo.com/v1/finance/search?q={ticker}"
        response = requests.get(url, headers=get_yahoo_headers(), timeout=10)
        data = response.json()
        if data.get("quotes"):
            quotes = data["quotes"]
            for q in quotes:
                if q.get("symbol") == ticker and "shortname" in q:
                    return q["shortname"]
                if q.get("symbol") == ticker and "longname" in q:
                    return q["longname"]
            if "shortname" in quotes[0]:
                return quotes[0]["shortname"]
            if "longname" in quotes[0]:
                return quotes[0]["longname"]
    except Exception as e:
        logger.error(f"Error fetching ETF name for {ticker}: {e}")
    return ticker

def get_yahoo_history_with_currency(ticker: str, start_date: datetime):
    """Fetches historical daily data and the currency from the v8 chart API."""
    try:
        p1 = int(start_date.timestamp())
        p2 = int(datetime.now().timestamp())
        
        url = f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}?period1={p1}&period2={p2}&interval=1d"
        response = requests.get(url, headers=get_yahoo_headers(), timeout=15)
        if response.status_code == 200:
            data = response.json()
            result_list = data.get("chart", {}).get("result", [])
            if not result_list:
                return None, "EUR"
                
            result = result_list[0]
            meta = result.get("meta", {})
            currency = meta.get("currency", "EUR")
            
            timestamps = result.get("timestamp", [])
            indicators = result.get("indicators", {}).get("quote", [{}])[0]
            closes = indicators.get("close", [])
            
            if timestamps and closes:
                # Filter out None values from closes and corresponding timestamps
                valid_data = [(datetime.fromtimestamp(t), c) for t, c in zip(timestamps, closes) if c is not None]
                if not valid_data:
                    return None, currency
                
                df = pd.DataFrame(valid_data, columns=['Date', 'Close'])
                return df, currency
    except Exception as e:
        logger.error(f"Error fetching Yahoo history for {ticker}: {e}")
    return None, "EUR"

def find_nearest_trading_day(df, target_date):
    """Finds the first available trading day on or after the target_date."""
    ts = pd.Timestamp(target_date.date())
    available_dates = df[df['Date'] >= ts]
    if not available_dates.empty:
        return available_dates.iloc[0]
    return None

def get_exchange_rate(from_currency: str, to_currency: str = "EUR"):
    if not from_currency or from_currency == to_currency:
        return 1.0
    
    # Common aliases
    factor = 1.0
    if from_currency == "GBp": # Great British Pence
        from_currency = "GBP"
        factor = 0.01

    ticker = f"{from_currency}{to_currency}=X"
    try:
        url = f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}?interval=1d&range=1d"
        response = requests.get(url, headers=get_yahoo_headers(), timeout=10)
        data = response.json()
        result_list = data.get("chart", {}).get("result", [])
        if result_list:
            meta = result_list[0].get("meta", {})
            price = meta.get("regularMarketPrice")
            if price:
                return float(price) * factor
    except Exception as e:
        logger.error(f"Error fetching exchange rate for {ticker}: {e}")
    
    fallbacks = {
        ("USD", "EUR"): 0.92,
        ("GBP", "EUR"): 1.18,
        ("CHF", "EUR"): 1.03
    }
    return fallbacks.get((from_currency, to_currency), 1.0) * factor

def get_current_price_with_currency(ticker: str):
    try:
        url = f"https://query1.finance.yahoo.com/v8/finance/chart/{ticker}?interval=1d&range=1d"
        response = requests.get(url, headers=get_yahoo_headers(), timeout=10)
        data = response.json()
        result_list = data.get("chart", {}).get("result", [])
        if result_list:
            meta = result_list[0].get("meta", {})
            return {
                "price": float(meta.get("regularMarketPrice", 0)),
                "currency": meta.get("currency", "EUR")
            }
    except Exception as e:
        logger.error(f"Error fetching current price for {ticker}: {e}")
    return None

def get_current_price(ticker: str):
    info = get_current_price_with_currency(ticker)
    if info:
        price = info["price"]
        currency = info["currency"]
        if currency != "EUR":
            rate = get_exchange_rate(currency, "EUR")
            return price * rate
        return price
    return None

def calculate_transactions_for_investment(db: Session, investment: models.Investment):
    """Calculates all transactions for a single investment entry."""
    candidates = isin_to_tickers(investment.etf_ticker)
    
    df = None
    currency = "EUR"
    resolved_ticker = investment.etf_ticker
    
    for ticker in candidates:
        logger.info(f"Trying ticker {ticker} for investment {investment.id}")
        df, currency = get_yahoo_history_with_currency(ticker, investment.start_date)
        if df is not None and not df.empty:
            resolved_ticker = ticker
            break
    
    if df is None or df.empty:
        logger.error(f"Could not fetch history for any candidates of {investment.etf_ticker}. Candidates: {candidates}")
        return

    rate_df = None
    if currency != "EUR":
        from_curr = currency
        factor = 1.0
        if from_curr == "GBp":
            from_curr = "GBP"
            factor = 0.01
            
        rate_ticker = f"{from_curr}EUR=X"
        rate_df, _ = get_yahoo_history_with_currency(rate_ticker, investment.start_date)
        if rate_df is not None and not rate_df.empty:
            rate_df['Close'] = rate_df['Close'] * factor
    
    db.query(models.Transaction).filter(models.Transaction.investment_id == investment.id).delete()
    
    inserted_dates = set()

    if investment.type == "one_time":
        row = find_nearest_trading_day(df, investment.start_date)
        if row is not None:
            dt = row['Date'].to_pydatetime()
            price_raw = float(row['Close'])
            
            rate = 1.0
            if rate_df is not None and not rate_df.empty:
                rate_row = find_nearest_trading_day(rate_df, dt)
                if rate_row is not None:
                    rate = float(rate_row['Close'])
                else:
                    rate = get_exchange_rate(currency, "EUR")
            elif currency != "EUR":
                rate = get_exchange_rate(currency, "EUR")
                
            price_eur = price_raw * rate
            shares = investment.amount / price_eur
            db.add(models.Transaction(
                user_id=investment.user_id,
                investment_id=investment.id,
                investment=investment,
                date=dt,
                amount_invested=investment.amount,
                shares_bought=shares,
                price_per_share=price_eur,
                etf_ticker=resolved_ticker
            ))
    
    elif investment.type == "recurring":
        start_date = investment.start_date
        current_date = datetime.now()
        
        temp_date = datetime(start_date.year, start_date.month, investment.buy_day)
        if temp_date < start_date:
            if temp_date.month == 12:
                temp_date = datetime(temp_date.year + 1, 1, investment.buy_day)
            else:
                temp_date = datetime(temp_date.year, temp_date.month + 1, investment.buy_day)

        while temp_date <= current_date:
            row = find_nearest_trading_day(df, temp_date)
            if row is not None:
                dt = row['Date'].to_pydatetime()
                if dt not in inserted_dates:
                    inserted_dates.add(dt)
                    price_raw = float(row['Close'])
                    
                    rate = 1.0
                    if rate_df is not None and not rate_df.empty:
                        rate_row = find_nearest_trading_day(rate_df, dt)
                        if rate_row is not None:
                            rate = float(rate_row['Close'])
                        else:
                            rate = get_exchange_rate(currency, "EUR")
                    elif currency != "EUR":
                        rate = get_exchange_rate(currency, "EUR")
                        
                    price_eur = price_raw * rate
                    shares = investment.amount / price_eur
                    db.add(models.Transaction(
                        user_id=investment.user_id,
                        investment_id=investment.id,
                        investment=investment,
                        date=dt,
                        amount_invested=investment.amount,
                        shares_bought=shares,
                        price_per_share=price_eur,
                        etf_ticker=resolved_ticker
                    ))
            
            if temp_date.month == 12:
                temp_date = datetime(temp_date.year + 1, 1, investment.buy_day)
            else:
                try:
                    temp_date = datetime(temp_date.year, temp_date.month + 1, investment.buy_day)
                except ValueError:
                    temp_date = datetime(temp_date.year, temp_date.month + 1, 28)

    db.commit()

def get_historical_prices(ticker: str, start_date: datetime):
    df, currency = get_yahoo_history_with_currency(ticker, start_date)
    if df is not None:
        prices = df.set_index('Date')['Close']
        if currency != "EUR":
            from_curr = currency
            factor = 1.0
            if from_curr == "GBp":
                from_curr = "GBP"
                factor = 0.01
            rate_ticker = f"{from_curr}EUR=X"
            rate_df, _ = get_yahoo_history_with_currency(rate_ticker, start_date)
            
            if rate_df is not None and not rate_df.empty:
                rate_df['Close'] = rate_df['Close'] * factor
                rate_series = rate_df.set_index('Date')['Close']
                # Reindex rate_series to match prices index using forward fill
                rate_aligned = rate_series.reindex(prices.index, method='ffill')
                rate_aligned = rate_aligned.bfill().fillna(get_exchange_rate(currency, "EUR"))
                prices = prices * rate_aligned
            else:
                rate = get_exchange_rate(currency, "EUR")
                prices = prices * rate
        return prices
    return pd.Series()
