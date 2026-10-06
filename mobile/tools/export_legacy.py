#!/usr/bin/env python3
"""Exports the old server's depots as CarloFolio import codes (one per grandparent account).

Only needs Python 3 (standard library). Copy the database off the server first, e.g.
    docker compose cp backend:/app/data/etf_tracker.db .
then run
    python3 export_legacy.py etf_tracker.db

Each printed line is a link. Paste it in the app under "QR-Code scannen" -> "Code einfügen"
(parent mode), check the depot, then share it to the grandparents' phone as a QR code.

Currency and name are looked up on Yahoo for each listing, so run it where Yahoo is reachable.
"""
import base64
import json
import re
import sqlite3
import sys
import time
import urllib.parse
import urllib.request
import zlib
from datetime import date, datetime

# Same link base as SHARE_URL in mobile/src/config.ts.
SHARE_URL = "https://rainerzufall00.github.io/carlofolio/i/"
ISIN_RE = re.compile(r"^[A-Z]{2}[A-Z0-9]{9}\d$")
TICKER_RE = re.compile(r"^[A-Za-z0-9.^=\-]{1,20}$")  # what the app accepts (codec.ts)
UA = {"User-Agent": "Mozilla/5.0"}


def yahoo(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=15) as r:
        return json.load(r)


def chart_meta(symbol):
    q = urllib.parse.quote(symbol)
    res = yahoo(f"https://query1.finance.yahoo.com/v8/finance/chart/{q}?range=5d&interval=1d")["chart"]["result"]
    return res[0]["meta"] if res else None


def resolve(symbol_or_isin):
    """Mirrors the old backend: prefer EUR exchanges for ISINs.

    Keep in line with rankQuotes() in mobile/src/core/yahoo.ts.
    """
    if not ISIN_RE.match(symbol_or_isin):
        return symbol_or_isin
    q = urllib.parse.quote(symbol_or_isin)
    quotes = yahoo(f"https://query2.finance.yahoo.com/v1/finance/search?q={q}").get("quotes", [])
    prio = {"XET": 10, "GER": 10, "FRA": 9, "STU": 8, "AMS": 8, "EBS": 8, "MIL": 8, "PAR": 8}

    def score(q):
        s = prio.get(q.get("exchange", ""), 0)
        sym = q.get("symbol", "")
        if sym.endswith(".DE"):
            s += 5
        elif sym.endswith(".F"):
            s += 4
        elif q.get("exchange") == "LSE":
            s = 1
        return s

    quotes = [q for q in quotes if q.get("symbol")]
    return max(quotes, key=score)["symbol"] if quotes else symbol_or_isin


def day_number(d):
    return (d - date(1970, 1, 1)).days


def parse_date(v):
    return datetime.fromisoformat(str(v)).date()


def encode(tuple_):
    raw = json.dumps(tuple_, separators=(",", ":"), ensure_ascii=False).encode()
    c = zlib.compressobj(9, zlib.DEFLATED, -15)  # raw deflate, as the app's CompressionStream('deflate-raw')
    data = c.compress(raw) + c.flush()
    # Same link the app shares: opens the app via the landing page (docs/i/), or paste it in the app.
    return SHARE_URL + "#z1." + base64.urlsafe_b64encode(data).decode().rstrip("=")


def main(path, lookup=chart_meta, resolver=resolve):
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    has_children = db.execute("SELECT name FROM sqlite_master WHERE name='children'").fetchone() is not None
    meta_cache = {}
    out = []
    for gp in db.execute("SELECT * FROM users WHERE role='grandparent' ORDER BY id").fetchall():
        kids = []
        if has_children and gp["parent_id"]:
            kids = db.execute("SELECT id, name FROM children WHERE parent_id=? ORDER BY id", (gp["parent_id"],)).fetchall()
        kid_idx = {k["id"]: i for i, k in enumerate(kids)}
        plans = []
        for inv in db.execute("SELECT * FROM investments WHERE user_id=? ORDER BY id", (gp["id"],)).fetchall():
            txns = db.execute(
                "SELECT etf_ticker, date FROM transactions WHERE investment_id=? ORDER BY date", (inv["id"],)
            ).fetchall()
            ticker = txns[0]["etf_ticker"] if txns else resolver(inv["etf_ticker"])
            if not TICKER_RE.match(ticker or ""):
                print(f"Warnung: Ticker {ticker!r} (Investment {inv['id']}) wird von der App abgelehnt.", file=sys.stderr)
            if ticker not in meta_cache:
                meta_cache[ticker] = lookup(ticker) or {}
            meta = meta_cache[ticker]
            recurring = inv["type"] == "recurring"
            end = 0
            if recurring and not inv["active"] and txns:
                end = day_number(parse_date(txns[-1]["date"]))  # stopped plan: ends after its last execution
            plans.append([
                f"p{inv['id']}",
                inv["etf_ticker"] if ISIN_RE.match(inv["etf_ticker"] or "") else "",
                ticker,
                meta.get("currency", "EUR"),
                (inv["custom_name"] or meta.get("longName") or meta.get("shortName") or ticker)[:120],  # codec limit
                float(inv["amount"]),
                0 if recurring else 1,
                day_number(parse_date(inv["start_date"])),
                min(max(int(inv["buy_day"] or 1), 1), 28) if recurring else 0,
                end,
                kid_idx.get(inv["child_id"], -1) if "child_id" in inv.keys() else -1,
            ])
        name = gp["display_names"] or gp["username"]
        depot = [1, f"legacy{gp['id']}", name[:80], int(time.time()), [[f"k{k['id']}", k["name"][:60]] for k in kids], plans]
        out.append((name, len(plans), encode(depot)))
    return out


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    for name, n, link in main(sys.argv[1]):
        print(f"# {name} ({n} Sparpläne)\n{link}\n")
