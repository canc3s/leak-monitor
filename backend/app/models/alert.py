from sqlalchemy import Column, String, Integer, Boolean, Text, JSON
from app.db.base_class import Base

class AlertConfigModel(Base):
    __tablename__ = "alert_configs"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False, default="")
    provider = Column(String(50), nullable=False, default="") # webhook, slack, email, console
    enabled = Column(Boolean, default=True, nullable=False)
    config = Column(JSON, nullable=False, default={})
    filters = Column(JSON, nullable=False, default={}) # { "severities": [], "org_ids": [], "rule_ids": [] }
    template = Column(Text, nullable=False, default="") # Jinja2 template
