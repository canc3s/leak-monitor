from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from app.models.config import GitHubConfigModel, TelegramConfigModel
from app.schemas.config import GitHubConfigCreate, TelegramConfigCreate
from typing import List, Optional

# --- GitHub ---
async def create_github_config(session: AsyncSession, config: GitHubConfigCreate) -> GitHubConfigModel:
    db_config = GitHubConfigModel(**config.dict())
    session.add(db_config)
    await session.commit()
    await session.refresh(db_config)
    return db_config

async def get_github_configs(session: AsyncSession) -> List[GitHubConfigModel]:
    result = await session.execute(select(GitHubConfigModel))
    return result.scalars().all()

async def get_active_github_configs(session: AsyncSession) -> List[GitHubConfigModel]:
    result = await session.execute(select(GitHubConfigModel).where(GitHubConfigModel.is_active == True))
    return result.scalars().all()

async def delete_github_config(session: AsyncSession, config_id: int):
    stmt = delete(GitHubConfigModel).where(GitHubConfigModel.id == config_id)
    await session.execute(stmt)
    await session.commit()

# --- Telegram ---
async def create_or_update_telegram_config(session: AsyncSession, config: TelegramConfigCreate) -> TelegramConfigModel:
    # We assume only one active Telegram config for now, or we just update the first one
    result = await session.execute(select(TelegramConfigModel).limit(1))
    existing = result.scalar_one_or_none()
    
    if existing:
        for key, value in config.dict().items():
            setattr(existing, key, value)
        await session.commit()
        await session.refresh(existing)
        return existing
    else:
        db_config = TelegramConfigModel(**config.dict())
        session.add(db_config)
        await session.commit()
        await session.refresh(db_config)
        return db_config

async def get_telegram_config(session: AsyncSession) -> Optional[TelegramConfigModel]:
    result = await session.execute(select(TelegramConfigModel).limit(1))
    return result.scalar_one_or_none()
