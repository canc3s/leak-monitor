from sqlalchemy import Column, Integer, Text, ForeignKey
from sqlalchemy.orm import relationship
from app.db.base_class import Base

class FindingContextModel(Base):
    __tablename__ = "finding_contexts"

    id = Column(Integer, primary_key=True, index=True)
    finding_id = Column(Integer, unique=True, index=True, nullable=False, default=0)
    context = Column(Text, nullable=False, default="")

    # Relationship back to finding
    finding = relationship(
        "FindingModel",
        back_populates="context_data",
        primaryjoin="FindingContextModel.finding_id==FindingModel.id",
        foreign_keys=[finding_id]
    )
