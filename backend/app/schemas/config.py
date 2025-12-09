from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class GitHubConfigBase(BaseModel):
    token: str
    description: Optional[str] = None
    is_active: bool = True

class GitHubConfigCreate(GitHubConfigBase):
    pass

class GitHubConfig(GitHubConfigBase):
    id: int
    rate_limit_remaining: int
    rate_limit_reset: int
    last_used: Optional[datetime]
    created_at: datetime

    class Config:
        from_attributes = True

class TelegramConfigBase(BaseModel):
    api_id: str
    api_hash: str
    session_name: str = "leak_monitor_session"
    phone_number: Optional[str] = None
    is_active: bool = True

class TelegramConfigCreate(TelegramConfigBase):
    pass

class TelegramConfig(TelegramConfigBase):
    id: int

    class Config:
        from_attributes = True
