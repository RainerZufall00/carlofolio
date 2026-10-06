"""Generates Yahoo-style fixtures and runs the legacy Python backend on them.

Writes tests/fixtures/yahoo.json (what the fake Yahoo API serves) and
tests/fixtures/golden.json (what the old FastAPI engine computed). The TypeScript
engine is tested against golden.json, so these files are committed and this script
is only needed again if the fixture scenario changes.

The legacy backend was removed from the repository after the port. To regenerate, restore it at
the repo root from the last commit that had it, then run (needs its Python dependencies):
    git checkout c0aedf4 -- backend
    TZ=UTC python tests/parity/gen_golden.py
"""
import json
import os
import random
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import parse_qs, urlparse

HERE = Path(__file__).resolve().parent
FIXTURES = HERE.parent / "fixtures"
BACKEND = HERE.parents[2] / "backend"

os.environ.setdefault("SECRET_KEY", "x" * 40)
os.environ["DATABASE_URL"] = "sqlite://"
sys.path.insert(0, str(BACKEND))

# --- Fixture scenario ---------------------------------------------------------------

HOLIDAYS = {"2022-12-26", "2023-04-07", "2023-12-25", "2024-01-01"}
DATA_START = datetime(2021, 12, 1, tzinfo=timezone.utc)
DATA_END = datetime(2024, 6, 28, tzinfo=timezone.utc)

# symbol -> (isin, name, currency, timezone, UTC hour of the daily bar, start price, current price)
SYMBOLS = {
    "EUNL.DE": ("IE00B4L5Y983", "iShares Core MSCI World", "EUR", "Europe/Berlin", 7, 70.0, 98.765),
    "CSPX.L": ("IE00B5BMR087", "iShares Core S&P 500 USD", "USD", "Europe/London", 8, 400.0, 555.55),
    "VUKE.L": ("IE00B810Q511", "Vanguard FTSE 100", "GBp", "Europe/London", 8, 3300.0, 3700.0),
    "USDEUR=X": (None, "USD/EUR", "EUR", "Europe/London", 0, 0.88, 0.91),
    "GBPEUR=X": (None, "GBP/EUR", "EUR", "Europe/London", 0, 1.16, 1.17),
}


def make_chart(symbol, seed):
    _, name, currency, tz, hour, price, current = SYMBOLS[symbol]
    rng = random.Random(seed)
    ts, closes = [], []
    d = DATA_START
    while d <= DATA_END:
        if d.weekday() < 5 and d.strftime("%Y-%m-%d") not in HOLIDAYS:
            price *= 1 + rng.gauss(0.0004, 0.01 if "=X" not in symbol else 0.003)
            ts.append(int((d + timedelta(hours=hour)).timestamp()))
            # Yahoo occasionally returns null closes; both engines must skip them.
            closes.append(None if rng.random() < 0.01 else round(price, 4))
        d += timedelta(days=1)
    return {
        "meta": {
            "currency": currency,
            "symbol": symbol,
            "exchangeTimezoneName": tz,
            "regularMarketPrice": current,
            "longName": name,
            "shortName": name,
        },
        "timestamp": ts,
        "indicators": {"quote": [{"close": closes}]},
    }


CHARTS = {s: make_chart(s, i) for i, s in enumerate(SYMBOLS)}
ISIN_TO_SYMBOL = {v[0]: s for s, v in SYMBOLS.items() if v[0]}

# Investments: (key, isin, amount, type, start, buy_day, child)
INVESTMENTS = [
    ("world_monthly", "IE00B4L5Y983", 100.0, "recurring", "2022-01-15", 1, "A"),
    ("sp500_monthly", "IE00B5BMR087", 50.0, "recurring", "2022-03-01", 15, "B"),
    ("world_once_weekend", "IE00B4L5Y983", 1000.0, "one_time", "2022-06-18", 1, "A"),
    ("ftse_once", "IE00B810Q511", 500.0, "one_time", "2023-04-07", 1, None),
    ("sp500_late_monthly", "IE00B5BMR087", 25.0, "recurring", "2023-11-20", 28, None),
]


# --- Fake Yahoo ------------------------------------------------------------------------

class FakeResponse:
    def __init__(self, payload, status=200):
        self._payload = payload
        self.status_code = status

    def json(self):
        return self._payload


def fake_get(url, headers=None, timeout=None):
    u = urlparse(url)
    q = parse_qs(u.query)
    if u.path.endswith("/finance/search"):
        term = q["q"][0]
        symbol = ISIN_TO_SYMBOL.get(term, term)
        if symbol not in SYMBOLS:
            return FakeResponse({"quotes": []})
        return FakeResponse({"quotes": [{"symbol": symbol, "exchange": "GER", "shortname": SYMBOLS[symbol][1]}]})
    if "/finance/chart/" in u.path:
        symbol = u.path.rsplit("/", 1)[1]
        chart = CHARTS.get(symbol)
        if chart is None:
            return FakeResponse({"chart": {"result": None}}, 404)
        p1 = int(q["period1"][0]) if "period1" in q else None
        if p1 is None:  # range=1d request: only meta matters
            return FakeResponse({"chart": {"result": [{"meta": chart["meta"]}]}})
        idx = [i for i, t in enumerate(chart["timestamp"]) if t >= p1]
        res = {
            "meta": chart["meta"],
            "timestamp": [chart["timestamp"][i] for i in idx],
            "indicators": {"quote": [{"close": [chart["indicators"]["quote"][0]["close"][i] for i in idx]}]},
        }
        return FakeResponse({"chart": {"result": [res]}})
    raise AssertionError(f"unexpected URL {url}")


# --- Run the legacy engine ---------------------------------------------------------------

def main():
    import requests

    requests.get = fake_get
    import engine  # noqa: E402  (after patching requests.get)
    import main as app  # noqa: E402
    import database, models  # noqa: E402

    engine.requests.get = fake_get
    db = database.SessionLocal()
    parent = models.User(username="p", hashed_password="x", role="parent")
    db.add(parent)
    db.flush()
    gp = models.User(username="g", hashed_password="x", role="grandparent", parent_id=parent.id, display_names="Oma & Opa")
    db.add(gp)
    children = {k: models.Child(parent_id=parent.id, name=f"Kind {k}") for k in ("A", "B")}
    db.add_all(children.values())
    db.flush()

    inv_by_key = {}
    for key, isin, amount, typ, start, day, child in INVESTMENTS:
        inv = models.Investment(
            user_id=gp.id, etf_ticker=isin, custom_name=key, amount=amount, type=typ,
            start_date=datetime.fromisoformat(start), buy_day=day,
            child_id=children[child].id if child else None, active=True,
        )
        db.add(inv)
        db.flush()
        engine.calculate_transactions_for_investment(db, inv)
        inv_by_key[key] = inv

    dash = app._generate_dashboard_data(db, gp)

    def ser_portfolio(p):
        return {
            "child_name": p["child_name"],
            "total_invested": p["total_invested"],
            "current_value": p["current_value"],
            "returns_abs": p["returns_abs"],
            "returns_pct": p["returns_pct"],
            "assets": p["assets"],
            "chart": [[c["date"], c["total"], {k: v for k, v in c.items() if k not in ("date", "total")}] for c in p["chart_data"]],
        }

    txns = {}
    for key, inv in inv_by_key.items():
        rows = db.query(models.Transaction).filter(models.Transaction.investment_id == inv.id).order_by(models.Transaction.date).all()
        txns[key] = [[t.date.strftime("%Y-%m-%d"), t.etf_ticker, t.amount_invested, t.shares_bought, t.price_per_share] for t in rows]

    golden = {
        "investments": [
            {"key": k, "isin": i, "ticker": ISIN_TO_SYMBOL[i], "currency": SYMBOLS[ISIN_TO_SYMBOL[i]][2],
             "amount": a, "type": t, "start": s, "day": d, "child": c}
            for k, i, a, t, s, d, c in INVESTMENTS
        ],
        "transactions": txns,
        "overall": ser_portfolio(dash["overall"]),
        "children": [ser_portfolio(c) for c in dash["children"]],
    }
    FIXTURES.mkdir(exist_ok=True)
    (FIXTURES / "yahoo.json").write_text(json.dumps(CHARTS, separators=(",", ":")))
    (FIXTURES / "golden.json").write_text(json.dumps(golden, separators=(",", ":")))
    print("wrote", FIXTURES / "yahoo.json", FIXTURES / "golden.json")


if __name__ == "__main__":
    main()
