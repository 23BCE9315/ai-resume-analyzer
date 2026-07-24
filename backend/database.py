"""
database.py

SQLAlchemy engine and session configuration for the SQLite
database backing authentication and per-user history (resumes,
cover letters, job matches, portfolios, learning roadmaps).
"""

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

DATABASE_URL = "sqlite:///./placement_assistant.db"

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},  # required for SQLite + FastAPI's threaded requests
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    """
    FastAPI dependency that yields a database session and ensures
    it's closed after the request, even if an exception occurs.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """
    Creates all tables defined on Base's registered models if they
    don't already exist. Safe to call on every app startup — it
    won't touch existing tables/data.
    """
    Base.metadata.create_all(bind=engine)