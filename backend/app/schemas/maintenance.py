from typing import List, Optional
from pydantic import BaseModel
from app.schemas.rule import Rule
from app.schemas.organization import Organization
from app.schemas.alert import AlertConfig
from app.schemas.config import GitHubConfig, TelegramConfig, GitLabToken, GitLabSettings
from app.schemas.allowlist import GlobalAllowlist

class ExportData(BaseModel):
    rules: List[Rule] = []
    organizations: List[Organization] = []
    alerts: List[AlertConfig] = []
    github_tokens: List[GitHubConfig] = []
    gitlab_tokens: List[GitLabToken] = []
    gitlab_settings: Optional[GitLabSettings] = None
    telegram_config: Optional[TelegramConfig] = None
    allowlists: List[GlobalAllowlist] = []

class ImportResult(BaseModel):
    rules_count: int = 0
    organizations_count: int = 0
    alerts_count: int = 0
    github_tokens_count: int = 0
    gitlab_tokens_count: int = 0
    allowlists_count: int = 0
    settings_updated: bool = False
