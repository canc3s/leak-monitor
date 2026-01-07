from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, delete
from app.models.config import GitHubConfigModel, TelegramConfigModel, GitLabTokenModel, GitLabSettingsModel
from app.schemas.config import GitHubConfigCreate, TelegramConfigCreate, GitLabTokenCreate, GitLabSettingsCreate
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
    result = await session.execute(select(GitHubConfigModel).where(GitHubConfigModel.is_active == True, GitHubConfigModel.is_valid == True))
    return result.scalars().all()

async def delete_github_config(session: AsyncSession, config_id: int):
    stmt = delete(GitHubConfigModel).where(GitHubConfigModel.id == config_id)
    await session.execute(stmt)
    await session.commit()

async def invalidate_github_token(session: AsyncSession, token: str, error: str):
    result = await session.execute(select(GitHubConfigModel).where(GitHubConfigModel.token == token))
    config = result.scalar_one_or_none()
    if config:
        config.is_valid = False
        config.validation_error = error
        await session.commit()

async def update_github_token_rate_limit(session: AsyncSession, token: str, remaining: int, reset_timestamp: int):
    """Update token's rate limit info in DB."""
    from datetime import datetime
    result = await session.execute(select(GitHubConfigModel).where(GitHubConfigModel.token == token))
    config = result.scalar_one_or_none()
    if config:
        config.rate_limit_remaining = remaining
        config.rate_limit_reset = reset_timestamp
        config.last_used = datetime.utcnow()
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

# --- GitLab ---
async def create_gitlab_token(session: AsyncSession, config: GitLabTokenCreate) -> GitLabTokenModel:
    db_config = GitLabTokenModel(**config.dict())
    session.add(db_config)
    await session.commit()
    await session.refresh(db_config)
    return db_config

async def get_gitlab_tokens(session: AsyncSession) -> List[GitLabTokenModel]:
    result = await session.execute(select(GitLabTokenModel))
    return result.scalars().all()

async def get_active_gitlab_tokens(session: AsyncSession) -> List[GitLabTokenModel]:
    result = await session.execute(select(GitLabTokenModel).where(GitLabTokenModel.is_active == True))
    return result.scalars().all()

async def delete_gitlab_token(session: AsyncSession, token_id: int):
    stmt = delete(GitLabTokenModel).where(GitLabTokenModel.id == token_id)
    await session.execute(stmt)
    await session.commit()

async def create_or_update_gitlab_settings(session: AsyncSession, config: GitLabSettingsCreate) -> GitLabSettingsModel:
    result = await session.execute(select(GitLabSettingsModel).limit(1))
    existing = result.scalar_one_or_none()
    
    if existing:
        for key, value in config.dict().items():
            setattr(existing, key, value)
        await session.commit()
        await session.refresh(existing)
        return existing
    else:
        db_config = GitLabSettingsModel(**config.dict())
        session.add(db_config)
        await session.commit()
        await session.refresh(db_config)
        return db_config

async def get_gitlab_settings(session: AsyncSession) -> Optional[GitLabSettingsModel]:
    result = await session.execute(select(GitLabSettingsModel).limit(1))
    return result.scalar_one_or_none()
