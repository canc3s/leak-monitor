from sqlalchemy import Column, String, Integer, Float, Text, Boolean, JSON
from app.db.base_class import Base

class RuleModel(Base):
    __tablename__ = "rules"

    id = Column(String(255), primary_key=True, index=True, default="")
    description = Column(Text, nullable=False, default="")
    regex = Column(Text, nullable=False, default="")
    keywords = Column(JSON, nullable=False, default=[]) # List[str]
    entropy = Column(Float, nullable=False, default=0.0)
    secret_group = Column(Integer, nullable=False, default=0)
    path = Column(String(1024), nullable=False, default="")
    allowlists = Column(JSON, nullable=False, default=[]) # List[Allowlist]
    tags = Column(JSON, nullable=False, default=[]) # List[str]
    severity = Column(String(50), default="medium", nullable=False)
    
    is_enabled = Column(Boolean, default=True, nullable=False)
    save_context = Column(Boolean, default=False, nullable=False)
    source = Column(String(50), default="local", nullable=False) # local, gitleaks, custom
