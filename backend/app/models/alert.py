from sqlalchemy import Column, String, Integer, Boolean, Text, JSON
from app.db.base_class import Base

class AlertConfigModel(Base):
    __tablename__ = "alert_configs"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    provider = Column(String(50), nullable=False) # webhook, email, dingtalk, feishu, wecom
    enabled = Column(Boolean, default=True)
    config = Column(JSON, nullable=False) # URL, secrets, etc.
    filters = Column(JSON, nullable=True) # { "severities": [], "org_ids": [], "rule_ids": [] }
    template = Column(Text, nullable=True) # Jinja2 template
