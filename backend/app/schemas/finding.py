from typing import Optional
from pydantic import BaseModel
from app.schemas.rule import Severity

class Finding(BaseModel):
    rule_id: str
    description: Optional[str] = None
    severity: Severity = Severity.MEDIUM
    match: str
    file_path: Optional[str] = None
    line: Optional[int] = None
    url: Optional[str] = None
    context: Optional[str] = None
    timestamp: float

    class Config:
        from_attributes = True
        use_enum_values = True
