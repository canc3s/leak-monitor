from pydantic import BaseModel
from typing import Optional, List, Any, Dict
from datetime import datetime

class ValidationResultBase(BaseModel):
    is_valid: bool
    identity: Optional[str] = None
    account_id: Optional[str] = None
    scopes: Optional[List[str]] = []
    meta: Optional[Dict[str, Any]] = {}
    secret: Optional[str] = None
    raw_response: Optional[str] = None

class ValidationResultCreate(ValidationResultBase):
    finding_id: int
    validator_id: str

class ValidationResult(ValidationResultBase):
    id: int
    finding_id: int
    validator_id: str
    validation_time: datetime

    class Config:
        from_attributes = True

class VerifyRequest(BaseModel):
    validator_id: str
    secret: str
    finding_id: Optional[int] = None
