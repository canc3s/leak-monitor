from sqlalchemy import Column, Integer, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.db.base_class import Base

class FindingContextModel(Base):
    __tablename__ = "finding_contexts"

    id = Column(Integer, primary_key=True, index=True)
    finding_id = Column(Integer, ForeignKey('findings.id'), unique=True, index=True)
    context = Column(Text, nullable=False)

    # Relationship back to finding
    finding = relationship("FindingModel", back_populates="context_data")
