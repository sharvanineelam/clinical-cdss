"""Clinical CDSS - Secure Administrator Bootstrap CLI Script

Usage:
    python scripts/create_admin.py --email admin@cdss.local --password "SecureAdmin123!" --name "System Administrator"

Options:
    --email     Admin email address (default: admin@cdss.local)
    --password  Admin password (default: Admin@123456)
    --name      Admin full name (default: System Administrator)
"""

import sys
import os
import argparse
import asyncio

# Ensure parent directory is in sys.path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from sqlalchemy import select
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker, AsyncSession
from app.config import settings
from app.database import Base
from app.models.user import User
from app.models.audit_log import AuditLog
from app.models.doctor import DoctorProfile
from app.models.patient import PatientProfile
from app.auth.security import hash_password


async def create_or_update_admin(email: str, password: str, full_name: str, db_url: str = None) -> bool:
    """Create a new administrator or update existing admin credentials idempotently."""
    email_clean = email.strip().lower()
    target_url = db_url or settings.DATABASE_URL

    engine = create_async_engine(target_url, echo=False, pool_pre_ping=True)
    async_session = async_sessionmaker(bind=engine, class_=AsyncSession, expire_on_commit=False)

    try:
        # Ensure schema tables exist
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

        async with async_session() as db:
            stmt = select(User).where(User.email == email_clean)
            result = await db.execute(stmt)
            existing_user = result.scalar_one_or_none()

            hashed_pw = hash_password(password)

            if existing_user:
                print(f"[i] User with email '{email_clean}' already exists (ID: {existing_user.id}, Role: {existing_user.role}).")
                existing_user.hashed_password = hashed_pw
                existing_user.role = "admin"
                existing_user.is_active = True
                if full_name:
                    existing_user.full_name = full_name.strip()

                log_entry = AuditLog(
                    user_id=existing_user.id,
                    action="ADMIN_PASSWORD_RESET_CLI",
                    resource_type="User",
                    resource_id=str(existing_user.id),
                    details=f"Admin account updated via CLI bootstrap script: {email_clean}",
                )
                db.add(log_entry)
                await db.commit()
                print(f"[OK] Administrator account updated successfully!")
                print(f"    - ID: {existing_user.id}")
                print(f"    - Email: {existing_user.email}")
                print(f"    - Full Name: {existing_user.full_name}")
                print(f"    - Role: {existing_user.role}")
                print(f"    - Status: Active")
                return True
            else:
                new_admin = User(
                    email=email_clean,
                    hashed_password=hashed_pw,
                    full_name=full_name.strip() or "System Administrator",
                    role="admin",
                    is_active=True,
                )
                db.add(new_admin)
                await db.flush()

                log_entry = AuditLog(
                    user_id=new_admin.id,
                    action="ADMIN_CREATE_CLI",
                    resource_type="User",
                    resource_id=str(new_admin.id),
                    details=f"Admin account provisioned via CLI bootstrap script: {email_clean}",
                )
                db.add(log_entry)
                await db.commit()
                print(f"[OK] Administrator account created successfully!")
                print(f"    - ID: {new_admin.id}")
                print(f"    - Email: {new_admin.email}")
                print(f"    - Full Name: {new_admin.full_name}")
                print(f"    - Role: {new_admin.role}")
                print(f"    - Status: Active")
                return True

    except Exception as e:
        print(f"[ERROR] Error provisioning administrator: {e}", file=sys.stderr)
        return False
    finally:
        await engine.dispose()


def main():
    parser = argparse.ArgumentParser(description="Clinical CDSS - Secure Administrator Bootstrap Tool")
    parser.add_argument("--email", default="admin@cdss.local", help="Admin email address")
    parser.add_argument("--password", default="Admin@123456", help="Admin password (min 6 characters)")
    parser.add_argument("--name", default="System Administrator", help="Admin full name")
    parser.add_argument("--db-url", default=None, help="Optional Database URL override (e.g. sqlite+aiosqlite:///./clinical_cdss.db)")

    args = parser.parse_args()

    if len(args.password) < 6:
        print("[!] Error: Password must be at least 6 characters long.", file=sys.stderr)
        sys.exit(1)

    print("==================================================")
    print("   Clinical CDSS - Administrator Account Provisioner")
    print("==================================================")
    success = asyncio.run(create_or_update_admin(args.email, args.password, args.name, args.db_url))
    if not success:
        sys.exit(1)


if __name__ == "__main__":
    main()


if __name__ == "__main__":
    main()
