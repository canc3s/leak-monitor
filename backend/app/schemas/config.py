from pydantic import BaseModel
from typing import Optional
from datetime import datetime

class GitHubConfigBase(BaseModel):
    token: str
    description: Optional[str] = None
    is_active: bool = True

class GitHubConfigCreate(GitHubConfigBase):
    description: str = ""

class GitHubConfig(GitHubConfigBase):
    id: int
    rate_limit_remaining: int
    rate_limit_reset: int
    last_used: Optional[datetime]
    created_at: datetime
    is_valid: bool = True
    validation_error: Optional[str] = None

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

    class Config:
        from_attributes = True

# GitLab Tokens
class GitLabTokenBase(BaseModel):
    token: str
    description: Optional[str] = None
    is_active: bool = True

class GitLabTokenCreate(GitLabTokenBase):
    pass

class GitLabToken(GitLabTokenBase):
    id: int
    created_at: datetime

    class Config:
        from_attributes = True

# GitLab Settings
class GitLabSettingsBase(BaseModel):
    url: str = "https://gitlab.com"
    is_active: bool = True

class GitLabSettingsCreate(GitLabSettingsBase):
    pass

class GitLabSettings(GitLabSettingsBase):
    id: int

    class Config:
        from_attributes = True
