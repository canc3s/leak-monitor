from sqlalchemy import Column, String, Integer, Boolean, DateTime
from sqlalchemy.sql import func
from app.db.base_class import Base

class GitHubConfigModel(Base):
    __tablename__ = "config_github"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String(255), unique=True, index=True, nullable=False)
    description = Column(String(255), nullable=False, default="")
    is_active = Column(Boolean, default=True, nullable=False)
    rate_limit_remaining = Column(Integer, default=5000, nullable=False)
    rate_limit_reset = Column(Integer, default=0, nullable=False) # Timestamp
    last_used = Column(DateTime(timezone=True), nullable=False, default=func.now()) # Or 1970-01-01
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    
    # Validation Status
    is_valid = Column(Boolean, default=True, nullable=False)
    validation_error = Column(String(255), nullable=True, default="")


class TelegramConfigModel(Base):
    __tablename__ = "config_telegram"

    id = Column(Integer, primary_key=True, index=True)
    api_id = Column(String(255), nullable=False, default="") 
    api_hash = Column(String(255), nullable=False, default="")
    session_name = Column(String(255), default="leak_monitor_session", nullable=False)
    phone_number = Column(String(50), nullable=False, default="")
    is_active = Column(Boolean, default=True, nullable=False)

    is_active = Column(Boolean, default=True)

class GitLabTokenModel(Base):
    __tablename__ = "config_gitlab_tokens"

    id = Column(Integer, primary_key=True, index=True)
    token = Column(String(255), unique=True, index=True, nullable=False)
    description = Column(String(255), nullable=False, default="")
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

class GitLabSettingsModel(Base):
    __tablename__ = "config_gitlab_settings"

    id = Column(Integer, primary_key=True, index=True)
    url = Column(String(255), default="https://gitlab.com", nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
