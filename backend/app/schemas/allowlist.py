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
    rule_id: Optional[str] = None
    description: str = ""
    is_enabled: bool = True

class GlobalAllowlistCreate(GlobalAllowlistBase):
    pass

class GlobalAllowlistUpdate(BaseModel):
    type: Optional[AllowlistType] = None
    value: Optional[str] = None
    rule_id: Optional[str] = None
    description: Optional[str] = None
    is_enabled: Optional[bool] = None

class GlobalAllowlist(GlobalAllowlistBase):
    id: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
