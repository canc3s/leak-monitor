from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_db
from app.schemas.config import GitHubConfig, GitHubConfigCreate, TelegramConfig, TelegramConfigCreate
from app.db import crud_config
from typing import List

router = APIRouter()

# --- GitHub ---
@router.post("/github", response_model=GitHubConfig)
async def add_github_token(config: GitHubConfigCreate, db: AsyncSession = Depends(get_db)):
    return await crud_config.create_github_config(db, config)

@router.get("/github", response_model=List[GitHubConfig])
async def list_github_tokens(db: AsyncSession = Depends(get_db)):
    return await crud_config.get_github_configs(db)

@router.delete("/github/{config_id}")
async def delete_github_token(config_id: int, db: AsyncSession = Depends(get_db)):
    await crud_config.delete_github_config(db, config_id)
    return {"message": "Token deleted"}

# --- Telegram ---
@router.post("/telegram", response_model=TelegramConfig)
async def update_telegram_config(config: TelegramConfigCreate, db: AsyncSession = Depends(get_db)):
    return await crud_config.create_or_update_telegram_config(db, config)

@router.get("/telegram", response_model=TelegramConfig)
async def get_telegram_config(db: AsyncSession = Depends(get_db)):
    config = await crud_config.get_telegram_config(db)
    if not config:
        raise HTTPException(status_code=404, detail="Telegram config not set")
    return config
