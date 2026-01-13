from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from app.db.session import get_db
from app.schemas.config import GitHubConfig, GitHubConfigCreate, TelegramConfig, TelegramConfigCreate
from app.db import crud_config
from typing import List
from datetime import datetime

router = APIRouter()

# --- GitHub ---
from app.validators.github import GitHubValidator

@router.post("/github", response_model=GitHubConfig)
async def add_github_token(config: GitHubConfigCreate, db: AsyncSession = Depends(get_db)):
    validator = GitHubValidator()
    validation_result = await validator.validate(config.token)
    
    if not validation_result.is_valid:
        raise HTTPException(status_code=400, detail=validation_result.raw_response)
        
    try:
        return await crud_config.create_github_config(db, config)
    except Exception as e:
        # Check for duplicate entry (IntegrityError)
        error_msg = str(e).lower()
        if "duplicate" in error_msg or "unique" in error_msg:
            raise HTTPException(status_code=400, detail="Token already exists")
        raise HTTPException(status_code=500, detail=f"Failed to add token: {str(e)}")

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

# --- GitLab ---
from app.schemas.config import GitLabToken, GitLabTokenCreate, GitLabSettings, GitLabSettingsCreate

@router.post("/gitlab/tokens", response_model=GitLabToken)
async def add_gitlab_token(config: GitLabTokenCreate, db: AsyncSession = Depends(get_db)):
    return await crud_config.create_gitlab_token(db, config)

@router.get("/gitlab/tokens", response_model=List[GitLabToken])
async def list_gitlab_tokens(db: AsyncSession = Depends(get_db)):
    return await crud_config.get_gitlab_tokens(db)

@router.delete("/gitlab/tokens/{token_id}")
async def delete_gitlab_token(token_id: int, db: AsyncSession = Depends(get_db)):
    await crud_config.delete_gitlab_token(db, token_id)
    return {"message": "Token deleted"}

@router.post("/gitlab/settings", response_model=GitLabSettings)
async def update_gitlab_settings(config: GitLabSettingsCreate, db: AsyncSession = Depends(get_db)):
    return await crud_config.create_or_update_gitlab_settings(db, config)

@router.get("/gitlab/settings", response_model=GitLabSettings)
async def get_gitlab_settings(db: AsyncSession = Depends(get_db)):
    config = await crud_config.get_gitlab_settings(db)
    if not config:
        return GitLabSettings(
            id=0,
            url="https://gitlab.com",
            is_active=True
        )
    return config
