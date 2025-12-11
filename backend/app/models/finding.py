from sqlalchemy import Column, String, Integer, Float, Text
from sqlalchemy.orm import relationship
from app.db.base_class import Base

class FindingModel(Base):
    __tablename__ = "findings"

    id = Column(Integer, primary_key=True, index=True)
    rule_id = Column(String(255), index=True, nullable=False, default="")
    description = Column(Text, nullable=False, default="")
    severity = Column(String(50), index=True, nullable=False, default="medium") # Index for filtering by severity
    match_content = Column(Text, nullable=False, default="")
    file_path = Column(String(1024), nullable=False, default="")
    url = Column(String(1024), nullable=False, default="")
    source = Column(String(50), index=True, nullable=False, default="") # github, telegram, etc.
    status = Column(String(50), default="new", index=True, nullable=False) # new, reviewed, false_positive
    timestamp = Column(Float, index=True, nullable=False, default=0.0) # Index for sorting/range queries
    content_hash = Column(String(64), unique=True, index=True, nullable=False, default="")
    organization_id = Column(Integer, index=True, nullable=False, default=0)

    # Relationship to context
    context_data = relationship(
        "FindingContextModel",
        uselist=False,
        back_populates="finding",
        cascade="all, delete-orphan",
        primaryjoin="FindingModel.id==FindingContextModel.finding_id",
        foreign_keys="FindingContextModel.finding_id"
    )
