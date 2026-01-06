from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, JSON
from sqlalchemy.sql import func
from app.db.base_class import Base

class FindingValidationModel(Base):
    __tablename__ = "finding_validations"

    id = Column(Integer, primary_key=True, index=True)
    finding_id = Column(Integer, index=True, default=0)
    validator_id = Column(String(100), default="")
    is_valid = Column(Boolean, default=False, index=True)
    validation_time = Column(DateTime, server_default=func.now())
    identity = Column(String(255), default="")
    secret = Column(Text, default="")
    account_id = Column(String(255), default="")
    scopes = Column(JSON, default=list)
    meta = Column(JSON, default=dict)
    raw_response = Column(Text, default="")
