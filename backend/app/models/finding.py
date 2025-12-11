from sqlalchemy import Column, String, Integer, Float, Text
from sqlalchemy.orm import relationship
from app.db.base_class import Base

class FindingModel(Base):
    __tablename__ = "findings"

    id = Column(Integer, primary_key=True, index=True)
    rule_id = Column(String(255), index=True)
    description = Column(Text, nullable=True)
    severity = Column(String(50), index=True) # Index for filtering by severity
    match_content = Column(Text)
    file_path = Column(String(1024))
    url = Column(String(1024))
    source = Column(String(50), index=True) # github, telegram, etc.
    status = Column(String(50), default="new", index=True) # new, reviewed, false_positive
    timestamp = Column(Float, index=True) # Index for sorting/range queries
    content_hash = Column(String(64), unique=True, index=True)
    organization_id = Column(Integer, nullable=True, index=True)

    # Relationship to context
    context_data = relationship("FindingContextModel", uselist=False, back_populates="finding", cascade="all, delete-orphan")
