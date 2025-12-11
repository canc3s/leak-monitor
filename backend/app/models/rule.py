from sqlalchemy import Column, String, Integer, Float, Text, Boolean, JSON
from app.db.base_class import Base

class RuleModel(Base):
    __tablename__ = "rules"

    id = Column(String(255), primary_key=True, index=True)
    description = Column(Text, nullable=True)
    regex = Column(Text, nullable=True)
    keywords = Column(JSON, nullable=True) # List[str]
    entropy = Column(Float, nullable=True)
    secret_group = Column(Integer, nullable=True)
    path = Column(String(1024), nullable=True)
    allowlists = Column(JSON, nullable=True) # List[Allowlist]
    tags = Column(JSON, nullable=True) # List[str]
    severity = Column(String(50), default="medium")
    
    is_enabled = Column(Boolean, default=True)
    save_context = Column(Boolean, default=False)
    source = Column(String(50), default="local") # local, gitleaks, custom
