from sqlalchemy import Column, String, Integer, Text, Boolean, DateTime
from sqlalchemy.sql import func
from app.db.base_class import Base

class GlobalAllowlistModel(Base):
    __tablename__ = "global_allowlists"

    id = Column(Integer, primary_key=True, index=True)
    type = Column(String(50), index=True, nullable=False, default="path") # path, regex, stopword
    value = Column(Text, nullable=False, default="")
    rule_id = Column(String(255), nullable=False, default="", index=True) # If empty, global. If set, specific to rule.
    description = Column(Text, nullable=False, default="")
    is_enabled = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
