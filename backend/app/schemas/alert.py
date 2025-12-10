from pydantic import BaseModel
from typing import Optional, Dict, List, Any

class AlertConfigBase(BaseModel):
    name: str
    provider: str
    enabled: bool = True
    config: Dict[str, Any]
    filters: Optional[Dict[str, Any]] = None
    template: Optional[str] = None

class AlertConfigCreate(AlertConfigBase):
    pass

class AlertConfigUpdate(BaseModel):
    name: Optional[str] = None
    provider: Optional[str] = None
    enabled: Optional[bool] = None
    config: Optional[Dict[str, Any]] = None
    filters: Optional[Dict[str, Any]] = None
    template: Optional[str] = None

class AlertConfig(AlertConfigBase):
    id: int

    class Config:
        from_attributes = True
