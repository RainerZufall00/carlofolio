from fastapi import FastAPI, Depends, HTTPException, Header, status
from fastapi.security import OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy.sql import text
from datetime import timedelta, datetime
from typing import List, Optional
from contextlib import asynccontextmanager

import os
import secrets

import models, schemas, auth, database, engine

# NOTE: every route handler and dependency below is deliberately a *sync* `def`, not `async def`.
# They all do blocking work — SQLAlchemy queries, bcrypt hashing, and `requests` calls to Yahoo.
# FastAPI runs sync handlers in a threadpool, while `async def` handlers run on the single event
# loop: a `async def` here means one bcrypt hash or one slow ticker request freezes *every* other
# request in the app (a handful of concurrent logins was enough to stall it for 30s+).
# Do not convert these to `async def` unless the body actually awaits something.

# Sentinel the frontend sends back for "password unchanged" on update forms.
# It is never a valid password for a *new* account.
PASSWORD_UNCHANGED = "********"

# Out-of-band token required for the one-time /setup endpoint. When unset, /setup is disabled.
SETUP_TOKEN = (os.getenv("SETUP_TOKEN") or "").strip()

# Interactive API docs are off by default; they publish the full route inventory to anonymous users.
ENABLE_DOCS = (os.getenv("ENABLE_DOCS") or "").strip().lower() in ("1", "true", "yes")


def _require_new_password(password: Optional[str]) -> str:
    """Reject account creation without a real password (no shared default credential)."""
    if not password or password == PASSWORD_UNCHANGED:
        raise HTTPException(status_code=422, detail="A password is required to create an account")
    return password


models.Base.metadata.create_all(bind=database.engine)

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("--- CarloFolio Backend Startup ---")
    db = database.SessionLocal()
    try:
        # Automatic SQLite Schema Patching for upgrades
        try:
            db.execute(text("SELECT child_id FROM investments LIMIT 1"))
        except Exception:
            print("Applying schema patch: Adding children table and child_id to investments...")
            db.rollback()
            try:
                db.execute(text("CREATE TABLE IF NOT EXISTS children (id INTEGER PRIMARY KEY, parent_id INTEGER, name TEXT)"))
                db.execute(text("ALTER TABLE investments ADD COLUMN child_id INTEGER"))
                db.commit()
                print("Schema patch applied successfully.")
            except Exception as e:
                print(f"Schema patch failed or already applied: {e}")
                db.rollback()
        
        # Data Migration for multi-child support
        print("Migrating legacy child_name data...")
        parents_with_child_name = db.query(models.User).filter(models.User.role == "parent", models.User.child_name.isnot(None)).all()
        for parent in parents_with_child_name:
            if not db.query(models.Child).filter(models.Child.parent_id == parent.id).first():
                new_child = models.Child(name=parent.child_name, parent_id=parent.id)
                db.add(new_child)
                db.commit()
                db.refresh(new_child)
                # Link all investments of grandparents of this parent to the new child
                grandparents = db.query(models.User).filter(models.User.parent_id == parent.id).all()
                for gp in grandparents:
                    invs = db.query(models.Investment).filter(models.Investment.user_id == gp.id).all()
                    for inv in invs:
                        if inv.child_id is None:
                            inv.child_id = new_child.id
                db.commit()
        print("Migration complete.")
        
        # Recalculate all investments to apply new currency logic
        print("Recalculating all investment transactions...")
        investments = db.query(models.Investment).all()
        for inv in investments:
            try:
                engine.calculate_transactions_for_investment(db, inv)
            except Exception as e:
                print(f"Error recalculating investment {inv.id}: {e}")
        print(f"Finished recalculating {len(investments)} investments.")

    finally:
        db.close()
    yield

app = FastAPI(
    title="CarloFolio API",
    lifespan=lifespan,
    docs_url="/docs" if ENABLE_DOCS else None,
    redoc_url="/redoc" if ENABLE_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_DOCS else None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://carlo.mueller-cloud.eu",
        "http://localhost:3000",
        "http://localhost:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/config")
def get_config(db: Session = Depends(database.get_db)):
    user_count = db.query(models.User).count()
    return {"auth_method": auth.AUTH_METHOD, "needs_setup": user_count == 0}

@app.post("/setup", response_model=schemas.User)
def setup_admin(
    user: schemas.UserCreate,
    x_setup_token: Optional[str] = Header(default=None, alias="X-Setup-Token"),
    db: Session = Depends(database.get_db),
):
    # An empty user table must not be enough to claim admin: require an out-of-band token,
    # so a wiped/recreated volume can't be seized by the first visitor from the internet.
    if not SETUP_TOKEN:
        raise HTTPException(
            status_code=403,
            detail="Setup is disabled. Set SETUP_TOKEN in the server environment to enable it.",
        )
    if not x_setup_token or not secrets.compare_digest(x_setup_token, SETUP_TOKEN):
        raise HTTPException(status_code=403, detail="Invalid or missing setup token")

    user_count = db.query(models.User).count()
    if user_count > 0:
        raise HTTPException(status_code=400, detail="Setup already complete")

    hashed_password = auth.get_password_hash(_require_new_password(user.password))
    db_user = models.User(username=user.username, hashed_password=hashed_password, is_admin=True, role="admin")
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@app.post("/token", response_model=schemas.Token)
def login_for_access_token(db: Session = Depends(database.get_db), form_data: OAuth2PasswordRequestForm = Depends()):
    user = db.query(models.User).filter(models.User.username == form_data.username).first()
    if not user or not auth.verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect credentials")
    access_token = auth.create_access_token(data={"sub": user.username}, expires_delta=timedelta(minutes=auth.ACCESS_TOKEN_EXPIRE_MINUTES))
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/users/me", response_model=schemas.User)
def read_users_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user

# Admin Routes
@app.get("/admin/users", response_model=List[schemas.User])
def list_users(db: Session = Depends(database.get_db), admin: models.User = Depends(auth.get_admin_user)):
    return db.query(models.User).all()

@app.post("/admin/users", response_model=schemas.User)
def create_user(user: schemas.UserCreate, db: Session = Depends(database.get_db), admin: models.User = Depends(auth.get_admin_user)):
    hashed_password = auth.get_password_hash(_require_new_password(user.password))
    db_user = models.User(
        username=user.username, 
        hashed_password=hashed_password, 
        is_admin=user.is_admin,
        role=user.role,
        parent_id=user.parent_id,
        child_name=user.child_name,
        display_names=user.display_names
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@app.put("/admin/users/{user_id}", response_model=schemas.User)
def update_user(user_id: int, user_update: schemas.UserCreate, db: Session = Depends(database.get_db), admin: models.User = Depends(auth.get_admin_user)):
    db_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not db_user: raise HTTPException(status_code=404)
    db_user.username = user_update.username
    if user_update.password and user_update.password != PASSWORD_UNCHANGED:
        db_user.hashed_password = auth.get_password_hash(user_update.password)
    db_user.is_admin = user_update.is_admin
    db_user.role = user_update.role
    db_user.parent_id = user_update.parent_id
    db_user.child_name = user_update.child_name
    db_user.display_names = user_update.display_names
    db.commit()
    return db_user

@app.delete("/admin/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(database.get_db), admin: models.User = Depends(auth.get_admin_user)):
    db_user = db.query(models.User).filter(models.User.id == user_id).first()
    if not db_user or db_user.username == "admin": raise HTTPException(status_code=400)
    db.delete(db_user)
    db.commit()
    return {"message": "User deleted"}

@app.post("/admin/investments", response_model=schemas.Investment)
def create_investment(investment: schemas.InvestmentCreate, db: Session = Depends(database.get_db), admin: models.User = Depends(auth.get_admin_user)):
    db_investment = models.Investment(**investment.dict())
    db.add(db_investment)
    db.commit()
    db.refresh(db_investment)
    engine.calculate_transactions_for_investment(db, db_investment)
    return db_investment

@app.delete("/admin/investments/{investment_id}")
def delete_investment(investment_id: int, db: Session = Depends(database.get_db), admin: models.User = Depends(auth.get_admin_user)):
    db_inv = db.query(models.Investment).filter(models.Investment.id == investment_id).first()
    if not db_inv: raise HTTPException(status_code=404)
    db.delete(db_inv)
    db.commit()
    return {"message": "Investment deleted"}

# Parent Routes
@app.get("/parent/grandparents", response_model=List[schemas.User])
def list_grandparents(db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    return db.query(models.User).filter(models.User.parent_id == parent.id).all()

@app.post("/parent/grandparents", response_model=schemas.User)
def create_grandparent(user: schemas.UserCreate, db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    hashed_password = auth.get_password_hash(_require_new_password(user.password))
    db_user = models.User(
        username=user.username, 
        hashed_password=hashed_password, 
        is_admin=False,
        role="grandparent",
        parent_id=parent.id,
        display_names=user.display_names
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@app.put("/parent/grandparents/{user_id}", response_model=schemas.User)
def update_grandparent(user_id: int, user_update: schemas.UserCreate, db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    db_user = db.query(models.User).filter(models.User.id == user_id, models.User.parent_id == parent.id).first()
    if not db_user: raise HTTPException(status_code=404)
    db_user.username = user_update.username
    if user_update.password and user_update.password != PASSWORD_UNCHANGED:
        db_user.hashed_password = auth.get_password_hash(user_update.password)
    db_user.display_names = user_update.display_names
    db.commit()
    return db_user

@app.delete("/parent/grandparents/{user_id}")
def delete_grandparent(user_id: int, db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    db_user = db.query(models.User).filter(models.User.id == user_id, models.User.parent_id == parent.id).first()
    if not db_user: raise HTTPException(status_code=404)
    db.delete(db_user)
    db.commit()
    return {"message": "Grandparent deleted"}

@app.get("/parent/children", response_model=List[schemas.Child])
def list_children(db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    return db.query(models.Child).filter(models.Child.parent_id == parent.id).all()

@app.post("/parent/children", response_model=schemas.Child)
def create_child(child: schemas.ChildCreate, db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    db_child = models.Child(name=child.name, parent_id=parent.id)
    db.add(db_child)
    db.commit()
    db.refresh(db_child)
    return db_child

@app.delete("/parent/children/{child_id}")
def delete_child(child_id: int, db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    db_child = db.query(models.Child).filter(models.Child.id == child_id, models.Child.parent_id == parent.id).first()
    if not db_child: raise HTTPException(status_code=404)
    db.delete(db_child)
    db.commit()
    return {"message": "Child deleted"}

@app.post("/parent/investments", response_model=schemas.Investment)
def parent_create_investment(investment: schemas.InvestmentCreate, db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    # Verify the user_id belongs to this parent
    target_user = db.query(models.User).filter(models.User.id == investment.user_id, models.User.parent_id == parent.id).first()
    if not target_user: raise HTTPException(status_code=403, detail="Not authorized to manage this user")
    
    db_investment = models.Investment(**investment.dict())
    db.add(db_investment)
    db.commit()
    db.refresh(db_investment)
    engine.calculate_transactions_for_investment(db, db_investment)
    return db_investment

@app.delete("/parent/investments/{investment_id}")
def parent_delete_investment(investment_id: int, db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    db_inv = db.query(models.Investment).join(models.User).filter(models.Investment.id == investment_id, models.User.parent_id == parent.id).first()
    if not db_inv: raise HTTPException(status_code=404)
    db.delete(db_inv)
    db.commit()
    return {"message": "Investment deleted"}

@app.put("/parent/settings", response_model=schemas.User)
def update_parent_settings(user_update: schemas.UserCreate, db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    db_user = db.query(models.User).filter(models.User.id == parent.id).first()
    db_user.child_name = user_update.child_name
    db.commit()
    db.refresh(db_user)
    return db_user

def _calc_portfolio(transactions, investments, target_user, db, child_id=None, child_name=None):
    if not investments:
        return {
            "child_name": child_name, "child_id": child_id,
            "total_invested": 0, "current_value": 0, "returns_abs": 0, "returns_pct": 0,
            "assets": [], "transactions": [], "chart_data": []
        }
    
    asset_stats = []
    tickers = list(set([t.etf_ticker for t in transactions]))
    total_portfolio_invested = 0
    total_portfolio_value = 0
    hist_data_map = {}
    earliest_date = min([t.date for t in transactions]) if transactions else datetime.now()
    
    for ticker in tickers:
        asset_txns = [t for t in transactions if t.etf_ticker == ticker]
        t_invested = sum(t.amount_invested for t in asset_txns)
        t_shares = sum(t.shares_bought for t in asset_txns)
        
        curr_price = engine.get_current_price(ticker) or (asset_txns[-1].price_per_share if asset_txns else 0)
        curr_value = t_shares * curr_price
        
        r_abs = curr_value - t_invested
        r_pct = (r_abs / t_invested * 100) if t_invested > 0 else 0
        
        txn_match = next((t for t in asset_txns if t.investment_id is not None), None)
        inv_match = next((i for i in investments if txn_match and i.id == txn_match.investment_id), None)
        etf_name = inv_match.custom_name if inv_match and inv_match.custom_name else engine.get_etf_name(ticker)
        
        asset_stats.append({
            "etf_ticker": ticker,
            "etf_name": etf_name,
            "total_invested": round(t_invested, 2),
            "current_value": round(curr_value, 2),
            "total_shares": round(t_shares, 4),
            "returns_abs": round(r_abs, 2),
            "returns_pct": round(r_pct, 2),
            "current_price": round(curr_price, 2)
        })
        
        total_portfolio_invested += t_invested
        total_portfolio_value += curr_value
        
        hist_data_map[ticker] = engine.get_historical_prices(ticker, earliest_date)

    chart_data = []
    all_dates = sorted(list(set([d for prices in hist_data_map.values() for d in prices.index])))
    last_known_price = {ticker: 0 for ticker in tickers}
    
    for date in all_dates:
        point = {"date": date.strftime("%Y-%m-%d"), "total": 0}
        for ticker in tickers:
            shares_at_date = sum([t.shares_bought for t in transactions if t.etf_ticker == ticker and t.date <= date])
            if date in hist_data_map[ticker]:
                last_known_price[ticker] = hist_data_map[ticker][date]
            val = shares_at_date * last_known_price[ticker]
            point[ticker] = round(val, 2)
            point["total"] += val
        point["total"] = round(point["total"], 2)
        chart_data.append(point)

    portfolio_returns_abs = total_portfolio_value - total_portfolio_invested
    portfolio_returns_pct = (portfolio_returns_abs / total_portfolio_invested * 100) if total_portfolio_invested > 0 else 0

    return {
        "child_name": child_name,
        "child_id": child_id,
        "total_invested": round(total_portfolio_invested, 2),
        "current_value": round(total_portfolio_value, 2),
        "returns_abs": round(portfolio_returns_abs, 2),
        "returns_pct": round(portfolio_returns_pct, 2),
        "assets": asset_stats,
        "transactions": transactions,
        "chart_data": chart_data
    }

def _check_and_update_outdated_investments(db: Session, target_user: models.User):
    all_investments = db.query(models.Investment).filter(models.Investment.user_id == target_user.id).all()
    now = datetime.now()
    
    for inv in all_investments:
        if inv.type == "recurring" and inv.active:
            if now.day >= inv.buy_day:
                expected_year, expected_month = now.year, now.month
            else:
                expected_year = now.year - 1 if now.month == 1 else now.year
                expected_month = 12 if now.month == 1 else now.month - 1
                
            latest_txn = db.query(models.Transaction).filter(
                models.Transaction.investment_id == inv.id
            ).order_by(models.Transaction.date.desc()).first()
            
            needs_update = False
            if not latest_txn:
                if inv.start_date.year < expected_year or (inv.start_date.year == expected_year and inv.start_date.month <= expected_month):
                    needs_update = True
            else:
                if latest_txn.date.year < expected_year or (latest_txn.date.year == expected_year and latest_txn.date.month < expected_month):
                    needs_update = True
                    
            if needs_update:
                try:
                    engine.calculate_transactions_for_investment(db, inv)
                except Exception as e:
                    print(f"Failed to update investment {inv.id}: {e}")

def _generate_dashboard_data(db: Session, target_user: models.User):
    _check_and_update_outdated_investments(db, target_user)
    
    all_investments = db.query(models.Investment).filter(models.Investment.user_id == target_user.id).all()
    all_transactions = db.query(models.Transaction).filter(models.Transaction.user_id == target_user.id).order_by(models.Transaction.date).all()
    
    overall = _calc_portfolio(all_transactions, all_investments, target_user, db)
    
    children_data = []
    parent_user = None
    if target_user.parent_id:
        parent_user = db.query(models.User).filter(models.User.id == target_user.parent_id).first()
        
    if parent_user:
        children = db.query(models.Child).filter(models.Child.parent_id == parent_user.id).all()
        for child in children:
            c_invs = [i for i in all_investments if i.child_id == child.id]
            c_txns = [t for t in all_transactions if t.investment_id in [i.id for i in c_invs]]
            children_data.append(_calc_portfolio(c_txns, c_invs, target_user, db, child.id, child.name))
            
    return {
        "display_names": target_user.display_names,
        "overall": overall,
        "children": children_data
    }

# User Dashboard
@app.get("/dashboard", response_model=schemas.DashboardData)
def get_dashboard(db: Session = Depends(database.get_db), current_user: models.User = Depends(auth.get_current_user)):
    return _generate_dashboard_data(db, current_user)

@app.get("/parent/dashboard/{grandparent_id}", response_model=schemas.DashboardData)
def get_parent_grandparent_dashboard(grandparent_id: int, db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    grandparent = db.query(models.User).filter(models.User.id == grandparent_id, models.User.parent_id == parent.id).first()
    if not grandparent:
        raise HTTPException(status_code=403, detail="Not authorized to view this user's dashboard")
    return _generate_dashboard_data(db, grandparent)
