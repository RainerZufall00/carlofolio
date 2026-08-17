import re

with open('/home/matze/carlofolio/backend/main.py', 'r') as f:
    content = f.read()

# 1. Update lifespan for data migration
lifespan_old = """        # Recalculate all investments to apply new currency logic"""
lifespan_new = """        # Data Migration for multi-child support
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
        
        # Recalculate all investments to apply new currency logic"""
content = content.replace(lifespan_old, lifespan_new)

# 2. Add Parent routes for children
parent_routes_old = """@app.post("/parent/investments", response_model=schemas.Investment)"""
parent_routes_new = """@app.get("/parent/children", response_model=List[schemas.Child])
async def list_children(db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    return db.query(models.Child).filter(models.Child.parent_id == parent.id).all()

@app.post("/parent/children", response_model=schemas.Child)
async def create_child(child: schemas.ChildCreate, db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    db_child = models.Child(name=child.name, parent_id=parent.id)
    db.add(db_child)
    db.commit()
    db.refresh(db_child)
    return db_child

@app.delete("/parent/children/{child_id}")
async def delete_child(child_id: int, db: Session = Depends(database.get_db), parent: models.User = Depends(auth.get_parent_user)):
    db_child = db.query(models.Child).filter(models.Child.id == child_id, models.Child.parent_id == parent.id).first()
    if not db_child: raise HTTPException(status_code=404)
    db.delete(db_child)
    db.commit()
    return {"message": "Child deleted"}

@app.post("/parent/investments", response_model=schemas.Investment)"""
content = content.replace(parent_routes_old, parent_routes_new)

# 3. Replace _generate_dashboard_data
generate_old = content[content.find("def _generate_dashboard_data"):content.find("# User Dashboard")]
generate_new = """def _calc_portfolio(transactions, investments, target_user, db, child_id=None, child_name=None):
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

def _generate_dashboard_data(db: Session, target_user: models.User):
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

"""
content = content.replace(generate_old, generate_new)

with open('/home/matze/carlofolio/backend/main.py', 'w') as f:
    f.write(content)
