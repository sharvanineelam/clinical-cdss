from typing import AsyncGenerator
from sqlalchemy import create_engine, event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

from app.config import settings

# Async Engine and Session
connect_args = {"check_same_thread": False} if settings.DATABASE_URL.startswith("sqlite") else {}
async_engine = create_async_engine(
    settings.DATABASE_URL,
    echo=False,
    future=True,
    pool_pre_ping=True,
    connect_args=connect_args
)

AsyncSessionLocal = async_sessionmaker(
    bind=async_engine,
    class_=AsyncSession,
    expire_on_commit=False,
    autocommit=False,
    autoflush=False
)

# Synchronous Engine for Alembic migrations and sync scripts (seed data)
sync_connect_args = {"check_same_thread": False} if settings.SYNC_DATABASE_URL.startswith("sqlite") else {}
sync_engine = create_engine(
    settings.SYNC_DATABASE_URL,
    echo=False,
    future=True,
    pool_pre_ping=True,
    connect_args=sync_connect_args
)

if settings.DATABASE_URL.startswith("sqlite"):
    @event.listens_for(async_engine.sync_engine, "connect")
    def _enable_sqlite_fk_async(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    @event.listens_for(sync_engine, "connect")
    def _enable_sqlite_fk_sync(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


class Base(DeclarativeBase):
    """Declarative Base class for all SQLAlchemy 2.0 models."""
    pass


async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """Dependency that yields an asynchronous database session."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()


async def init_db() -> None:
    """Initialize database tables asynchronously if needed."""
    # Import all models to ensure they are registered with Base.metadata
    from app import models  # noqa: F401
    from sqlalchemy import text

    async with async_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
        # Safe non-destructive column additions for existing SQLite databases
        if settings.DATABASE_URL.startswith("sqlite"):
            res = await conn.execute(text("PRAGMA table_info(knowledge_documents)"))
            existing_cols = {row[1] for row in res.fetchall()}
            for col_name, col_type in [
                ("title", "VARCHAR(255)"),
                ("category", "VARCHAR(100)"),
                ("source_reference", "VARCHAR(500)"),
            ]:
                if col_name not in existing_cols:
                    await conn.execute(text(f"ALTER TABLE knowledge_documents ADD COLUMN {col_name} {col_type}"))
