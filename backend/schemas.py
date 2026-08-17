from pydantic import BaseModel
from typing import List, Optional, Dict
from datetime import datetime

class ChildBase(BaseModel):
    name: str

class ChildCreate(ChildBase):
    pass

class Child(ChildBase):
    id: int
    parent_id: int

    class Config:
        from_attributes = True

class UserBase(BaseModel):
    username: str

class UserCreate(UserBase):
    password: Optional[str] = None
    is_admin: bool = False # Legacy
    role: str = "grandparent"
    parent_id: Optional[int] = None
    child_name: Optional[str] = None # Legacy
    display_names: Optional[str] = None

class InvestmentBase(BaseModel):
    etf_ticker: str
    custom_name: Optional[str] = None
    amount: float
    start_date: datetime
    type: str # "recurring", "one_time"
    buy_day: int = 1
    active: bool = True

class InvestmentCreate(InvestmentBase):
    user_id: int
    child_id: Optional[int] = None

class Investment(InvestmentBase):
    id: int
    user_id: int
    child_id: Optional[int] = None

    class Config:
        from_attributes = True

class User(UserBase):
    id: int
    is_admin: bool
    role: str
    parent_id: Optional[int] = None
    child_name: Optional[str] = None
    display_names: Optional[str] = None
    investments: List[Investment] = []
    children: List[Child] = []

    class Config:
        from_attributes = True

class Transaction(BaseModel):
    id: int
    date: datetime
    amount_invested: float
    shares_bought: float
    price_per_share: float
    etf_ticker: str
    investment_id: Optional[int]

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

class AssetStats(BaseModel):
    etf_ticker: str
    etf_name: str
    total_invested: float
    current_value: float
    total_shares: float
    returns_abs: float
    returns_pct: float
    current_price: float

class PortfolioData(BaseModel):
    child_name: Optional[str] = None
    child_id: Optional[int] = None
    total_invested: float
    current_value: float
    returns_abs: float
    returns_pct: float
    assets: List[AssetStats]
    transactions: List[Transaction]
    chart_data: List[dict]

class DashboardData(BaseModel):
    display_names: Optional[str] = None
    overall: PortfolioData
    children: List[PortfolioData]
