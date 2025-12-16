from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, update, delete
from app.models.allowlist import GlobalAllowlistModel
from app.schemas.allowlist import GlobalAllowlistCreate, GlobalAllowlistUpdate
from typing import List, Optional

async def get_allowlists(session: AsyncSession, skip: int = 0, limit: int = 1000, type_filter: Optional[str] = None, rule_id_filter: Optional[str] = None) -> List[GlobalAllowlistModel]:
    query = select(GlobalAllowlistModel)
    if type_filter:
        query = query.where(GlobalAllowlistModel.type == type_filter)
    if rule_id_filter:
        query = query.where(GlobalAllowlistModel.rule_id == rule_id_filter)
    result = await session.execute(query.offset(skip).limit(limit))
    return result.scalars().all()

async def get_all_enabled_allowlists(session: AsyncSession) -> List[GlobalAllowlistModel]:
    result = await session.execute(select(GlobalAllowlistModel).where(GlobalAllowlistModel.is_enabled == True))
    return result.scalars().all()

async def create_allowlist(session: AsyncSession, allowlist: GlobalAllowlistCreate) -> GlobalAllowlistModel:
    db_allowlist = GlobalAllowlistModel(**allowlist.dict())
    session.add(db_allowlist)
    await session.commit()
    await session.refresh(db_allowlist)
    return db_allowlist

async def update_allowlist(session: AsyncSession, allowlist_id: int, allowlist_data: GlobalAllowlistUpdate) -> Optional[GlobalAllowlistModel]:
    stmt = update(GlobalAllowlistModel).where(GlobalAllowlistModel.id == allowlist_id).values(**allowlist_data.dict(exclude_unset=True)).execution_options(synchronize_session="fetch")
    await session.execute(stmt)
    await session.commit()
    result = await session.execute(select(GlobalAllowlistModel).where(GlobalAllowlistModel.id == allowlist_id))
    return result.scalar_one_or_none()

async def delete_allowlist(session: AsyncSession, allowlist_id: int):
    stmt = delete(GlobalAllowlistModel).where(GlobalAllowlistModel.id == allowlist_id)
    await session.execute(stmt)
    await session.commit()
