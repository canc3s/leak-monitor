from typing import List, Optional, Union
from pydantic import BaseModel, Field
from enum import Enum

class Severity(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"

class Allowlist(BaseModel):
    description: Optional[str] = None
    regexes: List[str] = []
    paths: List[str] = []
    commits: List[str] = []
    stopwords: List[str] = []

class Rule(BaseModel):
    id: str
    description: Optional[str] = None
    regex: str = ""
    keywords: List[str] = []
    entropy: Optional[float] = None
    secretGroup: Optional[int] = None # Group index for secret extraction
    path: Optional[str] = None # File path regex
    
    allowlists: List[Allowlist] = []
    tags: List[str] = []
    severity: Severity = Severity.MEDIUM
    
    is_enabled: bool = True
    save_context: bool = False
    source: str = "local"

    class Config:
        from_attributes = True
        use_enum_values = True
