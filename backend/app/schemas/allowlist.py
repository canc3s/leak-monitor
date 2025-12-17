from typing import Optional
from pydantic import BaseModel
from enum import Enum
from datetime import datetime

class AllowlistType(str, Enum):
    PATH = "path"
    REGEX = "regex"
    STOPWORD = "stopword"

class GlobalAllowlistBase(BaseModel):
    type: AllowlistType
    value: str
    rule_id: str = ""  # Empty string for global, rule ID for rule-specific
    description: str = ""
    is_enabled: bool = True

class GlobalAllowlistCreate(GlobalAllowlistBase):
    pass

class GlobalAllowlistUpdate(BaseModel):
    type: Optional[AllowlistType] = None
    value: Optional[str] = None
    rule_id: Optional[str] = None  # Can be set to empty string for global
    description: Optional[str] = None
    is_enabled: Optional[bool] = None

class GlobalAllowlist(GlobalAllowlistBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
