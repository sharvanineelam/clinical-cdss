from typing import Optional, List, Tuple
from sqlalchemy import select, func, desc
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.audit_log import AuditLog
from app.models.user import User


async def create_audit_log(
    db: AsyncSession,
    user_id: Optional[int],
    action: str,
    resource_type: str,
    resource_id: Optional[str] = None,
    details: Optional[str] = None,
    ip_address: Optional[str] = None,
) -> AuditLog:
    """Create and persist an audit log entry."""
    audit_entry = AuditLog(
        user_id=user_id,
        action=action,
        resource_type=resource_type,
        resource_id=str(resource_id) if resource_id is not None else None,
        details=details,
        ip_address=ip_address,
    )
    db.add(audit_entry)
    await db.flush()
    return audit_entry


async def get_audit_logs(
    db: AsyncSession,
    skip: int = 0,
    limit: int = 50,
    user_id_filter: Optional[int] = None,
    action_filter: Optional[str] = None,
) -> Tuple[int, List[AuditLog]]:
    """Query audit logs with optional filters, pagination, and total count."""
    count_stmt = select(func.count(AuditLog.id))
    query_stmt = (
        select(AuditLog)
        .options(selectinload(AuditLog.user))
        .order_by(desc(AuditLog.timestamp))
    )

    if user_id_filter is not None:
        count_stmt = count_stmt.where(AuditLog.user_id == user_id_filter)
        query_stmt = query_stmt.where(AuditLog.user_id == user_id_filter)

    if action_filter is not None:
        count_stmt = count_stmt.where(AuditLog.action == action_filter)
        query_stmt = query_stmt.where(AuditLog.action == action_filter)

    total = (await db.execute(count_stmt)).scalar_one()
    query_stmt = query_stmt.offset(skip).limit(limit)
    result = await db.execute(query_stmt)
    items = list(result.scalars().all())

    return total, items
