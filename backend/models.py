from sqlalchemy import Column, Integer, String, Float, ForeignKey, DateTime, Boolean
from sqlalchemy.orm import relationship
from database import Base
import datetime

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    is_admin = Column(Boolean, default=False) # Keep for legacy compatibility during migration
    role = Column(String, default="grandparent") # admin, parent, grandparent
    parent_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    child_name = Column(String, nullable=True) # Legacy
    display_names = Column(String, nullable=True)

    investments = relationship("Investment", back_populates="user", cascade="all, delete-orphan")
    transactions = relationship("Transaction", back_populates="user", cascade="all, delete-orphan")
    children = relationship("Child", back_populates="parent", cascade="all, delete-orphan")
    
    # Self-referential relationship for parent -> grandparents
    managed_users = relationship("User", backref="manager", remote_side=[id])

class Child(Base):
    __tablename__ = "children"
    
    id = Column(Integer, primary_key=True, index=True)
    parent_id = Column(Integer, ForeignKey("users.id"))
    name = Column(String)
    
    parent = relationship("User", back_populates="children")
    investments = relationship("Investment", back_populates="child", cascade="all, delete-orphan")

class Investment(Base):
    __tablename__ = "investments"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    child_id = Column(Integer, ForeignKey("children.id"), nullable=True)
    etf_ticker = Column(String)
    custom_name = Column(String, nullable=True)
    amount = Column(Float)
    start_date = Column(DateTime)
    type = Column(String) # "recurring" or "one_time"
    buy_day = Column(Integer, default=1) # 1-28, only for recurring
    active = Column(Boolean, default=True)

    user = relationship("User", back_populates="investments")
    child = relationship("Child", back_populates="investments")
    transactions = relationship("Transaction", back_populates="investment")

class Transaction(Base):
    __tablename__ = "transactions"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    investment_id = Column(Integer, ForeignKey("investments.id"), nullable=True)
    date = Column(DateTime)
    amount_invested = Column(Float)
    shares_bought = Column(Float)
    price_per_share = Column(Float)
    etf_ticker = Column(String) # Cached for easier filtering

    user = relationship("User", back_populates="transactions")
    investment = relationship("Investment", back_populates="transactions")
