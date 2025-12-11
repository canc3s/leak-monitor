from sqlalchemy import Column, String, Integer, Float, Boolean
from app.db.base_class import Base
import time

class ScanHistoryModel(Base):
    __tablename__ = "scan_history"

    id = Column(Integer, primary_key=True, index=True)
    package_name = Column(String(255), index=True, nullable=False, default="")
    version = Column(String(255), index=True, nullable=False, default="")
    source = Column(String(50), index=True, nullable=False, default="")
    status = Column(String(50), default="scanned", nullable=False)
    timestamp = Column(Float, nullable=False, default=time.time)
    
    # Unique constraint on package_name + version + source
    # We can handle this via logic or unique index, let's use logic for now or composite unique constraint
    # __table_args__ = (UniqueConstraint('package_name', 'version', 'source', name='_package_uc'),)
```
