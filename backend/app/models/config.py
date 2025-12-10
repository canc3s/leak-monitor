from sqlalchemy import Column, String, Integer, Boolean, DateTime
from sqlalchemy.sql import func
from app.db.base_class import Base

class GitHubConfigModel(Base):
    __tablename__ = "config_github"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String(255), unique=True, index=True)
    description = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    rate_limit_remaining = Column(Integer, default=5000)
    rate_limit_reset = Column(Integer, default=0) # Timestamp
    last_used = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class TelegramConfigModel(Base):
    __tablename__ = "config_telegram"

    id = Column(Integer, primary_key=True, index=True)
    api_id = Column(String(255)) 
    api_hash = Column(String(255))
    session_name = Column(String(255), default="leak_monitor_session")
    phone_number = Column(String(50), nullable=True)
    is_active = Column(Boolean, default=True)

    is_active = Column(Boolean, default=True)

class GitLabTokenModel(Base):
    __tablename__ = "config_gitlab_tokens"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String(255), unique=True, index=True)
    description = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

class GitLabSettingsModel(Base):
    __tablename__ = "config_gitlab_settings"

    id = Column(Integer, primary_key=True, index=True)
    url = Column(String(255), default="https://gitlab.com")
    is_active = Column(Boolean, default=True)
